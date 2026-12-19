import json
import os
import pathlib
import shutil
import subprocess
import tempfile
import unittest
import xml.etree.ElementTree as ET


SCRIPTS = pathlib.Path(__file__).resolve().parents[1] / "scripts"


class HandheldLauncherTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)
        self.bin = self.root / "bin"
        self.bin.mkdir()
        shutil.copy(SCRIPTS / "handheld-launch.sh", self.root / "greenlight-desktop")
        shutil.copy(SCRIPTS / "handheld-fontconfig.py", self.root / "handheld-fontconfig.py")
        (self.root / "greenlight-desktop.real").write_text(
            "#!/usr/bin/env python3\n"
            "import json, os, sys\n"
            "print(json.dumps({'args': sys.argv[1:], 'preload': os.getenv('LD_PRELOAD'), "
            "'font': os.getenv('FONTCONFIG_FILE')}))\n"
        )
        (self.root / "greenlight-desktop.real").chmod(0o755)
        (self.bin / "xrandr").write_text(
            "#!/bin/sh\n"
            "echo 'Screen 0: minimum 16 x 16, current 1920 x 1080, maximum 32767 x 32767'\n"
        )
        (self.bin / "xrandr").chmod(0o755)
        self.env = {
            "HOME": str(self.root),
            "PATH": f"{self.bin}:/usr/bin:/bin",
            "SteamAppId": "123",
            "GAMESCOPE_WAYLAND_DISPLAY": "gamescope-0",
            "FONTCONFIG_FILE": "/custom/fonts.conf",
        }

    def launch(self, *args, **env):
        result = subprocess.run(
            ["bash", str(self.root / "greenlight-desktop"), *args],
            env={**self.env, **env}, capture_output=True, text=True, check=True,
        )
        return json.loads(result.stdout)

    def test_removes_only_steam_overlay_and_preserves_user_font(self):
        out = self.launch("--connect=example", LD_PRELOAD="libm.so.6:/steam/gameoverlayrenderer.so:libm.so.6")
        self.assertEqual(out["preload"], "libm.so.6:libm.so.6")
        self.assertEqual(out["font"], "/custom/fonts.conf")
        self.assertEqual(out["args"], ["--connect=example"])

    def test_vela_enables_vulkan_fullscreen_and_display_scale(self):
        out = self.launch("--enable-features=OtherFeature", VELA_NPUSR="1")
        self.assertIn("--use-angle=vulkan", out["args"])
        self.assertIn("--enable-features=OtherFeature,Vulkan", out["args"])
        self.assertIn("--fullscreen", out["args"])
        self.assertIn("--force-device-scale-factor=1.50", out["args"])

    def test_explicit_graphics_window_and_scale_are_respected(self):
        out = self.launch(
            "--use-angle=gl", "--windowed", "--force-device-scale-factor=2",
            VELA_NPUSR="1", LD_PRELOAD="/steam/gameoverlayrenderer.so",
        )
        self.assertEqual(out["args"], ["--use-angle=gl", "--windowed", "--force-device-scale-factor=2"])
        self.assertIsNone(out["preload"])

    def test_separate_feature_argument_is_merged_without_replacing_it(self):
        out = self.launch("--enable-features", "OtherFeature", VELA_NPUSR="1")
        self.assertIn("OtherFeature,Vulkan", out["args"])
        self.assertNotIn("--enable-features=Vulkan", out["args"])

    def test_explicitly_disabled_vulkan_is_not_reenabled(self):
        out = self.launch("--disable-features", "Vulkan", VELA_NPUSR="1")
        self.assertEqual(out["args"], ["--disable-features", "Vulkan"])

    def test_steam_overlay_opt_in_preserves_preload(self):
        out = self.launch("--test", LD_PRELOAD="/steam/gameoverlayrenderer.so", GREENLIGHT_STEAM_OVERLAY="1")
        self.assertEqual(out["preload"], "/steam/gameoverlayrenderer.so")

    def test_non_gamescope_and_opt_out_leave_environment_unchanged(self):
        for overrides in ({"GAMESCOPE_WAYLAND_DISPLAY": ""}, {"GREENLIGHT_HANDHELD_COMPAT": "0"}):
            with self.subTest(overrides=overrides):
                out = self.launch("--test", VELA_NPUSR="1", LD_PRELOAD="/steam/gameoverlayrenderer.so", **overrides)
                self.assertEqual(out["preload"], "/steam/gameoverlayrenderer.so")
                self.assertEqual(out["args"], ["--test"])

    def test_private_font_config_preserves_rules_and_changes_cache(self):
        source = self.root / "system" / "fonts.conf"
        source.parent.mkdir()
        source.write_text(
            '<fontconfig><dir>/usr/share/fonts</dir><include ignore_missing="yes">conf.d</include>'
            '<include prefix="xdg">fontconfig/conf.d</include><cachedir>/shared/cache</cachedir>'
            '<cachedir prefix="xdg">fontconfig</cachedir></fontconfig>'
        )
        marker = self.root / "fc-cache-env"
        (self.bin / "fc-cache").write_text(f'#!/bin/sh\nprintf "%s" "$FONTCONFIG_FILE" > "{marker}"\n')
        (self.bin / "fc-cache").chmod(0o755)
        result = subprocess.run(
            ["python3", str(SCRIPTS / "handheld-fontconfig.py"), str(source)],
            env={"HOME": str(self.root), "PATH": self.env["PATH"]},
            capture_output=True, text=True, check=True,
        )
        config = pathlib.Path(result.stdout.strip())
        root = ET.parse(config).getroot()
        self.assertEqual(root.findtext("dir"), "/usr/share/fonts")
        self.assertEqual(root.findall("include")[0].text, str(source.parent / "conf.d"))
        self.assertEqual(root.findall("include")[1].get("prefix"), "xdg")
        self.assertEqual([x.text for x in root.findall("cachedir")], [str(config.parent / "cache")])
        self.assertEqual(marker.read_text(), str(config))

    def test_font_cache_failure_is_reported(self):
        source = self.root / "fonts.conf"
        source.write_text("<fontconfig/>")
        (self.bin / "fc-cache").write_text("#!/bin/sh\nexit 1\n")
        (self.bin / "fc-cache").chmod(0o755)
        result = subprocess.run(
            ["python3", str(SCRIPTS / "handheld-fontconfig.py"), str(source)],
            env={"HOME": str(self.root), "PATH": self.env["PATH"]},
            capture_output=True, text=True,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("could not prepare private font cache", result.stderr)
        self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
