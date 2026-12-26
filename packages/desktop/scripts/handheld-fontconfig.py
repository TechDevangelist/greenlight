#!/usr/bin/env python3
import os
import pathlib
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET


def prepare(system_config, cache_home):
    system_config = pathlib.Path(system_config)
    base = pathlib.Path(cache_home) / "greenlight-desktop" / "fontconfig"
    cache = base / "cache"
    cache.mkdir(mode=0o700, parents=True, exist_ok=True)
    root = ET.parse(system_config).getroot()
    if root.tag != "fontconfig":
        raise ValueError(f"{system_config} is not a fontconfig configuration")
    for parent in root.iter():
        for child in list(parent):
            if child.tag == "cachedir":
                parent.remove(child)
            elif child.tag == "include" and child.text and not child.get("prefix"):
                include = child.text.strip()
                if include and not include.startswith(("~", "/")):
                    child.text = str(system_config.parent / include)
    ET.SubElement(root, "cachedir").text = str(cache)
    data = (
        b'<?xml version="1.0"?>\n'
        b'<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">\n'
        + ET.tostring(root, encoding="utf-8")
        + b"\n"
    )
    config = base / "fonts.conf"
    if not config.exists() or config.read_bytes() != data:
        fd, tmp = tempfile.mkstemp(prefix=".fonts-", dir=base)
        try:
            with os.fdopen(fd, "wb") as stream:
                stream.write(data)
            os.replace(tmp, config)
        finally:
            if os.path.exists(tmp):
                os.unlink(tmp)
    env = os.environ.copy()
    env["FONTCONFIG_FILE"] = str(config)
    subprocess.run(["fc-cache"], env=env, check=True, stdout=subprocess.DEVNULL)
    return config


if __name__ == "__main__":
    try:
        cache_home = os.environ.get("XDG_CACHE_HOME") or os.path.join(os.environ["HOME"], ".cache")
        if not os.path.isabs(cache_home):
            raise ValueError("XDG_CACHE_HOME must be an absolute path")
        print(prepare(sys.argv[1] if len(sys.argv) > 1 else "/etc/fonts/fonts.conf", cache_home))
    except (KeyError, OSError, ValueError, ET.ParseError, subprocess.CalledProcessError) as error:
        print(f"Greenlight: could not prepare private font cache: {error}", file=sys.stderr)
        sys.exit(1)
