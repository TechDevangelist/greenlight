import { contextBridge, ipcRenderer, shell } from 'electron'
import pkg from '../package.json'
import type { AppDialogOptions } from './helpers/app-dialogs'

let nextRequestId = 0

export const Preload = {

    onAppDialog(listener:(request: AppDialogOptions & { id: number }) => void){
        const wrapped = (_event, request: AppDialogOptions & { id: number }) => listener(request)
        ipcRenderer.on('app-dialog', wrapped)
        ipcRenderer.send('app-dialog-ready')
        return () => ipcRenderer.removeListener('app-dialog', wrapped)
    },

    respondAppDialog(id:number, response:number){
        ipcRenderer.send('app-dialog-response', id, response)
    },

    onDeviceCode(listener:(message:string | null) => void){
        const wrapped = (_event, message:string | null) => listener(message)
        ipcRenderer.on('device-code', wrapped)
        ipcRenderer.send('device-code-ready')
        return () => {
            ipcRenderer.removeListener('device-code', wrapped)
        }
    },

    send(channel:string, action:string, data = {}){
        return new Promise((resolve, reject) => {
            const requestId = ++nextRequestId

            // Wait for event back..
            const callbackFunction = (event, args) => {
                if(args.action === action && args.id === requestId){
                    ipcRenderer.removeListener(channel, callbackFunction)
                    
                    if(args.error === undefined)
                        resolve(args.data)
                    else {
                        // if(args.error.status){
                        //     alert('HTTP Status: ' + args.error.status + '\nPath:' + args.error.url + '\n' + args.error.body)
                        // } else {
                        //     alert(args.error)
                        // }
                        reject(args.error)
                    }
                }
            }

            ipcRenderer.on(channel, callbackFunction)

            ipcRenderer.send(channel, {
                id: requestId,
                action: action,
                data: data,
            })

        })
    },

    on(channel:string, listener){

        const wrapEvent = (event, args) => {
            listener(event, args.action, args.data)
        }

        ipcRenderer.on(channel, wrapEvent)

        return wrapEvent
    }, 

    onAction(channel:string, action:string, listener){

        const wrapEvent = (event, args) => {
            if(args.action === action){
                listener(event, args.data)
            }
        }

        ipcRenderer.on(channel, wrapEvent)

        return wrapEvent
    },

    removeListener(channel:string, listener){
        ipcRenderer.removeListener(channel, listener)
    },

    openExternal(url:string){
        shell.openExternal(url)
    },

    getVersion(){
        return pkg.version
    },

    isWebUI(){
        return false
    },
}

contextBridge.exposeInMainWorld('Greenlight', Preload)
