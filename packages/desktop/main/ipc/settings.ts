import IpcBase from './base'
import { defaultSettings } from '../../renderer/context/userContext.defaults'
import { setMainLanguage } from '../helpers/i18n'
import { getLosslessScalingStatus, setVelaLiveIniCompare, setVelaLiveIniFrameGeneration } from '../helpers/lossless-scaling'

export default class IpcSettings extends IpcBase {

    setSettings(args:(typeof defaultSettings)){
        return new Promise((resolve) => {
            // Check for changes which we need to take action on
            // const settings = this._application._store.get('settings', defaultSettings) as Object
            // const prevSettings = {...defaultSettings, ...settings}
            const newSettings = {...defaultSettings, ...args}

            // Perform save
            this._application._store.set('settings', newSettings)

            // Keep native dialogs in the selected language
            setMainLanguage(newSettings.language)

            resolve(newSettings)
        })
    }

    getSettings(){
        return new Promise<typeof defaultSettings>((resolve) => {
            const settings = this._application._store.get('settings', defaultSettings) as object
            resolve({...defaultSettings, ...settings})
        })
    }

    getEnhancementStatus(){
        return Promise.resolve(getLosslessScalingStatus())
    }

    setVelaLiveCompare(args:{ split:number; target?:'both'|'fg'|'sr' }){
        const split = Math.max(0, Math.min(100, Math.round(Number(args?.split) || 0)))
        const target = args?.target || 'both'
        const appId =
            process.env.STEAM_COMPAT_APP_ID ||
            process.env.SteamAppId ||
            process.env.STEAM_APP_ID ||
            ''

        const paths:string[] = []
        if(target === 'both' || target === 'fg'){
            const configured = process.env.VELA_NPUFG_LIVE_FILE
            paths.push(configured || (appId ? `/tmp/vela-live/npufg-${appId}.ini` : '/tmp/vela-live/npufg.ini'))
        }
        if(target === 'both' || target === 'sr'){
            const configured = process.env.VELA_NPUSR_LIVE_FILE
            paths.push(configured || (appId ? `/tmp/vela-live/npusr-${appId}.ini` : '/tmp/vela-live/npusr.ini'))
        }

        const failures = setVelaLiveIniCompare(paths, split)
        if(failures.length > 0){
            return Promise.reject(new Error(`Failed to update Vela live compare files: ${failures.join(', ')}`))
        }
        return Promise.resolve({ split, target, paths })
    }

    setVelaLiveFrameGeneration(args:{ enabled:boolean; multiplier?:number }){
        const appId =
            process.env.STEAM_COMPAT_APP_ID ||
            process.env.SteamAppId ||
            process.env.STEAM_APP_ID ||
            ''
        const livePath = process.env.VELA_NPUFG_LIVE_FILE ||
            (appId ? `/tmp/vela-live/npufg-${appId}.ini` : '/tmp/vela-live/npufg.ini')

        if(!setVelaLiveIniFrameGeneration(livePath, args.enabled, args.multiplier)){
            return Promise.reject(new Error(`Failed to update Vela live frame generation: ${livePath}`))
        }
        return Promise.resolve({ livePath, enabled: args.enabled, multiplier: args.multiplier })
    }

    getWebUIStatus(){
        return new Promise((resolve) => {
            resolve((this._application._webUI._express ? true : false))
        })
    }

    startWebUI(){
        return new Promise((resolve) => {
            const rawSettings = this._application._store.get('settings', defaultSettings) as object
            const settings = {...defaultSettings, ...rawSettings}
            this._application._webUI.startServer(settings.webui_port)
            resolve(true)
        })
    }


    stopWebUI(){
        return new Promise((resolve) => {
            this._application._webUI.stopServer()
            resolve(false)
        })
    }

    setLowResolution(){
        return new Promise((resolve) => {
            
            this.getSettings().then((settings) => {
                if(settings.app_lowresolution === false){
                    this._application._mainWindow.setSize(985, 615)
                    settings.app_lowresolution = true

                } else {
                    this._application._mainWindow.setSize(1280, 800)
                    settings.app_lowresolution = false
                }

                this.setSettings(settings).catch((error) => {
                    console.error('ERROR: Failed to save low resolution setting:', error)
                })
            }).catch((error) => {
                console.error('ERROR: Failed to retrieve settings:', error)
            })


            // if(this._application._mainWindow.height !)
            // this._application._mainWindow.setSize(960, 600)
             
            resolve(true)
        })
    }
}