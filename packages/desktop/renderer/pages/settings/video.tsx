import React from 'react'
import Head from 'next/head'
import SettingsSidebar from '../../components/settings/sidebar'
import Card from '../../components/ui/card'
import Button from '../../components/ui/button'
import Ipc from '../../lib/ipc'
import { useSettings } from '../../context/userContext'
import { defaultSettings } from '../../context/userContext.defaults'
import { useTranslation } from 'react-i18next'


function SettingsVideo() {
    const { settings, setSettings} = useSettings()
    const { t } = useTranslation()

    const [micDevices, setMicDevices] = React.useState<MediaDeviceInfo[]>([])
    const [enhancementStatus, setEnhancementStatus] = React.useState<{
        deckyLsfgInstalled: boolean;
        losslessScalingInstalled: boolean;
        zerofgInstalled: boolean;
        losslessDllPath: string;
        lsfgDllPath: string;
        zerofgLibraryPaths: string[];
        source: 'decky' | 'lsfg' | 'zerofg' | 'none';
    } | null>(null)

    // The "default" and "communications" entries are aliases of a real device: the choice "System default" replaces them.
    function loadMicDevices() {
        return navigator.mediaDevices.enumerateDevices().then((devices) => {
            setMicDevices(devices.filter((device) => device.kind === 'audioinput' && device.deviceId !== 'default' && device.deviceId !== 'communications'))
        }).catch(() => setMicDevices([]))
    }

    // The names of the devices are only shown once the microphone has been allowed, so the button asks for it first.
    function refreshMicDevices() {
        void navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
            stream.getTracks().forEach((track) => track.stop())
        }).catch(() => { /* not allowed: the list keeps the numbered names */ }).then(loadMicDevices)
    }

    function setMicDevice(deviceId: string){
        setSettings({
            ...settings,
            mic_device_id: deviceId,
        })
    }

    React.useEffect(() => {
        void loadMicDevices()
        Ipc.send('settings', 'getEnhancementStatus').then((status) => {
            setEnhancementStatus(status as typeof enhancementStatus)
        }).catch(() => setEnhancementStatus(null))
    }, [])

    function setVideoSize(e){
        setSettings({
            ...settings,
            video_size: e,
        })
    }

    function forceLowResolution(){
        Ipc.send('settings', 'setLowResolution').then(() => {
            console.log('Resizing main window...')
            setSettings({
                ...settings,
                app_lowresolution: (!settings.app_lowresolution),
            })
        })
    }

    function setAudioEnabled(){
        setSettings({
            ...settings,
            audio_enabled: (!settings.audio_enabled),
        })
    }

    function setVideoEnabled(){
        setSettings({
            ...settings,
            video_enabled: (!settings.video_enabled),
        })
    }

    function setUiScale(scale: number){
        setSettings({
            ...settings,
            app_ui_scale: scale,
        })
    }

    function setFsrEnabled(){
        setSettings({
            ...settings,
            fsr_enabled: !settings.fsr_enabled,
        })
    }

    function setFsrSharpness(sharpness: number){
        setSettings({
            ...settings,
            fsr_sharpness: sharpness,
        })
    }

    function setFrameGenerationEnabled(){
        if(enhancementStatus?.source === 'none') return
        setSettings({
            ...settings,
            frame_generation_enabled: !settings.frame_generation_enabled,
        })
    }

    function setFrameGenerationMultiplier(multiplier: number){
        setSettings({
            ...settings,
            frame_generation_multiplier: multiplier,
        })
    }

    function setFrameGenerationBackend(backend: 'auto'|'lsfg'|'zerofg'){
        setSettings({
            ...settings,
            frame_generation_backend: backend,
        })
    }

    function resetDefaults(){
        if(!confirm(t('settings.common.resetDefaultsConfirm'))) return

        setSettings({
            ...settings,
            video_enabled: defaultSettings.video_enabled,
            audio_enabled: defaultSettings.audio_enabled,
            audio_volume: defaultSettings.audio_volume,
            video_size: defaultSettings.video_size,
            app_lowresolution: defaultSettings.app_lowresolution,
            app_ui_scale: defaultSettings.app_ui_scale,
            fsr_enabled: defaultSettings.fsr_enabled,
            fsr_sharpness: defaultSettings.fsr_sharpness,
            split_compare: defaultSettings.split_compare,
            frame_generation_enabled: defaultSettings.frame_generation_enabled,
            frame_generation_backend: defaultSettings.frame_generation_backend,
            frame_generation_multiplier: defaultSettings.frame_generation_multiplier,
        })
    }

    return (
        <React.Fragment>
            <Head>
                <title>Greenlight - {t('settings.videoAudio.pageTitle')}</title>
            </Head>

            <SettingsSidebar>
                <Card>
                    <h1>{t('settings.videoAudio.title')}</h1>

                    <p>
                        <label>{t('settings.videoAudio.disableVideoLabel')}</label>
                        <span style={{ minWidth: 0 }}>
                            <input type='checkbox' aria-label={t('settings.videoAudio.disableVideoLabel')} onChange={ setVideoEnabled } checked={!settings.video_enabled} />
                        </span>
                    </p>

                    <p>
                        <label>{t('settings.videoAudio.aspectSizeLabel')}</label>
                        <select value={ settings.video_size } onChange={(e) => {
                            setVideoSize(e.target.value)
                        }}>
                            <option value='default'>{t('settings.videoAudio.aspectSizeValueDefault')}</option>
                            <option value='stretch'>{t('settings.videoAudio.aspectSizeValueStretch')}</option>
                            <option value='zoom'>{t('settings.videoAudio.aspectSizeValueZoom')}</option>
                        </select>
                    </p>

                    <p>
                        <label>{t('settings.videoAudio.forceLowResLabel')}</label>
                        <span style={{ minWidth: 0 }}>
                            <input type='checkbox' aria-label={t('settings.videoAudio.forceLowResLabel')} onChange={ forceLowResolution } checked={settings.app_lowresolution} />
                        </span><br />
                        <small>{t('settings.videoAudio.forceLowResDescription')}</small>
                    </p>

                    <p>
                        <label>Handheld UI scale</label>
                        <select value={settings.app_ui_scale} onChange={(e) => setUiScale(Number(e.target.value))}>
                            <option value={1}>1x</option>
                            <option value={1.5}>1.5x</option>
                            <option value={2}>2x</option>
                        </select><br />
                        <small>Applies to Steam/Gamescope launches after relaunch.</small>
                    </p>

                    <p>
                        <label>FSR 1.0</label>
                        <span style={{ minWidth: 0 }}>
                            <input type='checkbox' aria-label='FSR 1.0' onChange={setFsrEnabled} checked={settings.fsr_enabled} />
                        </span><br />
                        <small>Upscale and sharpen a lower-resolution stream. Native 1080p input receives only sharpening.</small>
                    </p>

                    {settings.fsr_enabled &&
                        <p>
                            <label>FSR sharpness</label>
                            <input type='range' min='0' max='2' step='0.1' value={settings.fsr_sharpness} onChange={(e) => setFsrSharpness(Number(e.target.value))} />
                            &nbsp;{settings.fsr_sharpness.toFixed(1)}
                        </p>
                    }

                    <p>
                        <label>Frame generation</label>
                        <span style={{ minWidth: 0 }}>
                            <input type='checkbox' aria-label='Frame generation' onChange={setFrameGenerationEnabled} checked={settings.frame_generation_enabled} disabled={enhancementStatus?.source !== 'decky' && enhancementStatus?.source !== 'lsfg'} />
                        </span><br />
                        <small>Uses an external, user-owned backend. No LSFG DLL, ZeroFG model, or frame-generation engine is bundled.</small>
                    </p>

                    {settings.frame_generation_enabled &&
                        <p>
                            <label>Frame generation backend</label>
                            <select value={settings.frame_generation_backend} onChange={(e) => setFrameGenerationBackend(e.target.value as 'auto'|'lsfg'|'zerofg')}>
                                <option value='auto'>Auto: LSFG first, ZeroFG fallback</option>
                                <option value='lsfg'>LSFG-VK / Decky</option>
                                <option value='zerofg'>ZeroFG (experimental)</option>
                            </select>
                        </p>
                    }

                    {settings.frame_generation_enabled &&
                        <p>
                            <label>Frame generation multiplier</label>
                            <select value={settings.frame_generation_multiplier} onChange={(e) => setFrameGenerationMultiplier(Number(e.target.value))}>
                                <option value={2}>2x</option>
                                <option value={3}>3x</option>
                                <option value={4}>4x</option>
                            </select>
                        </p>
                    }
                    {settings.frame_generation_enabled &&
                        <small>
                            {enhancementStatus?.source === 'decky'
                                ? 'Decky LSFG-VK detected: its per-game/profile controls are authoritative.'
                                : enhancementStatus?.source === 'lsfg'
                                    ? 'Lossless Scaling and lsfg-vk DLL detected. Greenlight can use the LSFG-VK layer when available.'
                                    : enhancementStatus?.source === 'zerofg'
                                        ? 'ZeroFG components detected, but the native Vulkan bridge is not bundled yet.'
                                    : 'No Lossless Scaling/LSFG-VK installation detected. Frame generation remains unavailable.'}
                        </small>
                    }
                </Card>

                <Card>
                    <h1>{t('settings.videoAudio.audioTitle')}</h1>

                    <p>
                        <label>{t('settings.videoAudio.disableAudioLabel')}</label>
                        <span style={{ minWidth: 0 }}>
                            <input type='checkbox' aria-label={t('settings.videoAudio.disableAudioLabel')} onChange={ setAudioEnabled } checked={!settings.audio_enabled} />
                        </span>
                    </p>

                    <p>
                        <label>{t('settings.videoAudio.micLabel')}</label>
                        <select value={ settings.mic_device_id || '' } onChange={(e) => {
                            setMicDevice(e.target.value)
                        }}>
                            <option value=''>{t('settings.videoAudio.micDefault')}</option>
                            {(settings.mic_device_id && !micDevices.some((device) => device.deviceId === settings.mic_device_id)) ?
                                <option value={settings.mic_device_id}>{t('settings.videoAudio.micUnavailable')}</option> : ''}
                            {micDevices.map((device, i) => {
                                return <option key={device.deviceId} value={device.deviceId}>{device.label || (t('settings.videoAudio.micUnnamed') + ' ' + (i + 1))}</option>
                            })}
                        </select>
                        &nbsp;
                        <Button label={<span><i className="fa-solid fa-arrows-rotate"></i></span>} title={t('settings.videoAudio.micRefreshBtn')} className='btn-small' onClick={ refreshMicDevices } /><br />
                        <small>{t('settings.videoAudio.micDescription')}</small>
                    </p>
                </Card>

                <p style={{ textAlign: 'right' }}>
                    <Button onClick={ resetDefaults } className='btn-small' label={ t('settings.common.resetDefaultsBtn') }></Button>
                </p>
            </SettingsSidebar>


        </React.Fragment>
    )
}

export default SettingsVideo
