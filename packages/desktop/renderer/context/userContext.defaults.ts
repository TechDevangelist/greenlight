export const defaultSettings = {
    xhome_bitrate: 0,
    xcloud_bitrate: 0,
    xcloud_show_non_entitled: true,
    video_profiles: [],
    stream_resolution: 0,
    preferred_game_language: 'en-US',
    controller_vibration: true,
    video_size: 'default',
    force_region_ip: '',
    input_touch: false,
    input_mousekeyboard: false,
    input_mouse_sensitivity: 50,
    input_mousekeyboard_config: {
        ArrowLeft: 'DPadLeft',
        ArrowUp: 'DPadUp',
        ArrowRight: 'DPadRight',
        ArrowDown: 'DPadDown',

        Enter: 'A',
        a: 'A',

        Backspace: 'B',
        b: 'B',

        x: 'X',
        y: 'Y',

        '[': 'LeftShoulder',
        ']': 'RightShoulder',

        '-': 'LeftTrigger',
        '=': 'RightTrigger',

        v: 'View',
        m: 'Menu',
        n: 'Nexus',
    },
    input_newgamepad: false,
    app_lowresolution: false,
    app_ui_scale: 1.5,
    fsr_enabled: false,
    fsr_sharpness: 0.2,
    split_compare: 0,
    frame_generation_enabled: false,
    frame_generation_backend: 'auto',
    frame_generation_multiplier: 2,

    video_enabled: true,
    audio_enabled: true,
    audio_volume: 1,
    mic_device_id: '', // empty = system default microphone

    // WebUI
    webui_autostart: false,
    webui_port: 9003,

    // Selected language for i18n. Empty means: follow the system language
    language: '',
}
