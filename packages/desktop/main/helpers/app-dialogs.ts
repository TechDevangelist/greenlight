import { BrowserWindow, ipcMain } from 'electron'

export type AppDialogText = { key: string } | { text: string }

export interface AppDialogOptions {
    message: AppDialogText[];
    buttons: string[];
    defaultId: number;
    cancelId: number;
}

interface PendingDialog {
    id: number;
    options: AppDialogOptions;
    resolve: (response: number) => void;
}

export default class AppDialogs {
    private ready = false
    private nextId = 0
    private pending: PendingDialog[] = []

    constructor(private getWindow: () => BrowserWindow | undefined) {
        ipcMain.on('app-dialog-ready', (event) => {
            if(event.sender !== this.getWindow()?.webContents) return
            this.ready = true
            this.deliver()
        })
        ipcMain.on('app-dialog-response', (event, id: number, response: number) => {
            const current = this.pending[0]
            if(!this.ready || event.sender !== this.getWindow()?.webContents || !current || current.id !== id ||
                !Number.isInteger(response) || response < 0 || response >= current.options.buttons.length) return
            this.pending.shift()
            current.resolve(response)
            this.deliver()
        })
    }

    windowLoading() {
        this.ready = false
    }

    show(options: AppDialogOptions): Promise<number> {
        return new Promise(resolve => {
            this.pending.push({ id: ++this.nextId, options, resolve })
            this.deliver()
        })
    }

    private deliver() {
        const window = this.getWindow()
        const current = this.pending[0]
        if(this.ready && window && !window.isDestroyed() && current) {
            window.webContents.send('app-dialog', { id: current.id, ...current.options })
        }
    }
}
