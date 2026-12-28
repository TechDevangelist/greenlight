import React from 'react'
import Head from 'next/head'
import Ipc from '../../lib/ipc'
import Card from '../../components/ui/card'
import SettingsSidebar from '../../components/settings/sidebar'
import { useTranslation } from 'react-i18next'
import { useSettings } from '../../context/userContext'
import { defaultSettings } from '../../context/userContext.defaults'

function SettingsDebug() {
    const { t } = useTranslation()
    const { settings, setSettings } = useSettings()
    const [appDebug, setAppDebug] = React.useState([])
    const [enhancementStatus, setEnhancementStatus] = React.useState<any>(null)
    const [split, setSplit] = React.useState(settings.split_compare ?? 0)

    function applyLiveStreamVideo(nextSettings:any){
        setSettings(nextSettings)
        const streamComponent = document.getElementById('streamComponent')
        if(streamComponent && nextSettings.video_size){
            streamComponent.className = `size_${nextSettings.video_size}`
        }
        const videoElements = document.querySelectorAll('video,canvas')
        for(const element of videoElements){
            if(element instanceof HTMLElement){
                element.style.opacity = nextSettings.video_enabled === false ? '0' : ''
            }
        }
        for(const audio of document.querySelectorAll('audio')){
            if(audio instanceof HTMLAudioElement){
                audio.muted = nextSettings.audio_enabled === false
                audio.volume = typeof nextSettings.audio_volume === 'number' ? nextSettings.audio_volume : 1
            }
        }
    }

    function applySplit(nextSplit:number){
        setSplit(nextSplit)
        setSettings({
            ...settings,
            split_compare: nextSplit,
        })
        window.dispatchEvent(new CustomEvent('greenlight:split-compare', {
            detail: { split: nextSplit },
        }))
    }

    function applyFrameGeneration(enabled:boolean, multiplier:number){
        const nextSettings = {
            ...settings,
            frame_generation_enabled: enabled,
            frame_generation_multiplier: multiplier,
        }
        setSettings(nextSettings)
        Ipc.send('settings', 'setVelaLiveFrameGeneration', {
            enabled,
            multiplier,
        }).catch((error) => console.error('Failed to set Vela live frame generation:', error))
    }

    function applyFsr(enabled:boolean, sharpness:number){
        const nextSettings = {
            ...settings,
            fsr_enabled: enabled,
            fsr_sharpness: sharpness,
        }
        setSettings(nextSettings)
        window.dispatchEvent(new CustomEvent('greenlight:fsr-settings', {
            detail: { enabled, sharpness },
        }))
    }

    React.useEffect(() => {
        if(appDebug.length === 0){
            Ipc.send('app', 'debug').then((debug) => {
                setAppDebug(debug)
            })
        }
        Ipc.send('settings', 'getEnhancementStatus').then((status) => {
            setEnhancementStatus(status)
        }).catch(() => setEnhancementStatus(null))
    }, [])

    return (
        <React.Fragment>
            <Head>
                <title>Greenlight - {t('settings.debug.pageTitle')}</title>
            </Head>

            <SettingsSidebar>
                <Card>
                    <h1>Live tuning</h1>

                    <p>
                        <label>Split compare</label>
                        <select value={split} onChange={(e) => applySplit(Number(e.target.value))}>
                            <option value={0}>Off</option>
                            <option value={25}>25%</option>
                            <option value={50}>50%</option>
                            <option value={75}>75%</option>
                        </select>
                        <br /><small>Off or 25/50/75 local before/after view for FSR 1.0. Frame-generation split support depends on the active external backend.</small>
                    </p>

                    <p>
                        <label>Video enabled</label>
                        <input type='checkbox' aria-label='Video enabled' checked={settings.video_enabled} onChange={(e) => applyLiveStreamVideo({
                            ...settings,
                            video_enabled: e.target.checked,
                        })} />
                    </p>

                    <p>
                        <label>Audio enabled</label>
                        <input type='checkbox' aria-label='Audio enabled' checked={settings.audio_enabled} onChange={(e) => applyLiveStreamVideo({
                            ...settings,
                            audio_enabled: e.target.checked,
                        })} />
                    </p>

                    <p>
                        <label>Volume</label>
                        <input type='range' min='0' max='1' step='0.05' value={settings.audio_volume ?? 1} onChange={(e) => applyLiveStreamVideo({
                            ...settings,
                            audio_volume: Number(e.target.value),
                        })} />
                        &nbsp;{Math.round((settings.audio_volume ?? 1) * 100)}%
                    </p>

                    <p>
                        <label>Aspect</label>
                        <select value={settings.video_size} onChange={(e) => applyLiveStreamVideo({
                            ...settings,
                            video_size: e.target.value,
                        })}>
                            <option value='default'>Default</option>
                            <option value='stretch'>Stretch</option>
                            <option value='zoom'>Zoom</option>
                        </select>
                        <br /><small>Live CSS change; no stream restart.</small>
                    </p>

                    <p>
                        <label>Frame generation</label>
                        <input type='checkbox' aria-label='Frame generation' checked={settings.frame_generation_enabled} disabled={enhancementStatus?.source !== 'decky' && enhancementStatus?.source !== 'lsfg'} onChange={(e) => applyFrameGeneration(e.target.checked, settings.frame_generation_multiplier)} />
                    </p>

                    {settings.frame_generation_enabled &&
                        <p>
                            <label>Frame generation multiplier</label>
                            <select value={settings.frame_generation_multiplier} onChange={(e) => applyFrameGeneration(true, Number(e.target.value))}>
                                <option value={2}>2x</option>
                                <option value={3}>3x</option>
                                <option value={4}>4x</option>
                            </select>
                        </p>
                    }

                    <p>
                        <label>FSR 1.0</label>
                        <input type='checkbox' aria-label='FSR 1.0' checked={settings.fsr_enabled} onChange={(e) => applyFsr(e.target.checked, settings.fsr_sharpness)} />
                    </p>

                    {settings.fsr_enabled &&
                        <p>
                            <label>FSR sharpness</label>
                            <input type='range' min='0' max='2' step='0.1' value={settings.fsr_sharpness} onChange={(e) => applyFsr(true, Number(e.target.value))} />
                            &nbsp;{settings.fsr_sharpness.toFixed(1)}
                        </p>
                    }

                    <p>
                        <label>Requires stream restart</label><br />
                        <small>Stream resolution, codec/H.264 profile, audio/video bitrate, UI scale, low-resolution window mode, microphone, and frame backend selection.</small>
                    </p>

                    {enhancementStatus && <p>
                        <small>
                            {enhancementStatus.source === 'decky'
                                ? 'Decky LSFG-VK detected.'
                                : enhancementStatus.source === 'lsfg'
                                    ? 'Lossless Scaling/LSFG-VK components detected.'
                                    : enhancementStatus.source === 'zerofg'
                                        ? 'ZeroFG components detected; native bridge required.'
                                        : 'No frame-generation backend detected.'}
                        </small>
                    </p>}
                </Card>
                <div id="page_settings_debug_application">
                    {
                        appDebug.map((item) => {
                            return (
                                <Card key={ item.name }>
                                    <h1>{ item.name }</h1>
                                    <ul className="kv-list">
                                        { item.data.map((dataItem, dataIndex) => {
                                            return (
                                                <li key={ item.name+'_'+dataIndex }>
                                                    <label>{dataItem.name}{ dataItem.name.length > 0 ? ':' : '' }</label>

                                                    {dataItem.value}
                                                </li>
                                            )
                                        })}
                                    </ul>
                                </Card>
                            )
                        })
                    }
                </div>
            </SettingsSidebar>


        </React.Fragment>
    )
}

export default SettingsDebug
