import React from 'react'
import { useTranslation } from 'react-i18next'
import Dialog from '../components/ui/dialog'
import type { AppDialogText } from '../../main/helpers/app-dialogs'

interface QueuedDialog {
    message: string;
    messageParts?: AppDialogText[];
    buttons: string[];
    defaultId: number;
    cancelId: number;
    queueId: number;
    respond?: (response: number) => void;
}

const AlertContext = React.createContext<(message: string) => void>(() => {
    throw new Error('DialogProvider is missing')
})
const DialogBusyContext = React.createContext(false)

export function useAlert() {
    return React.useContext(AlertContext)
}

export function useDialogBusy() {
    return React.useContext(DialogBusyContext)
}

export function DialogProvider({ children }: { children: React.ReactNode }) {
    const { t } = useTranslation(undefined, { useSuspense: false })
    const [queue, setQueue] = React.useState<QueuedDialog[]>([])
    const nextId = React.useRef(0)
    const handledId = React.useRef(0)
    const mainIds = React.useRef(new Set<number>())

    const enqueue = React.useCallback((options: Omit<QueuedDialog, 'queueId' | 'respond'>, respond?: (response: number) => void) => {
        const dialog = { ...options, queueId: ++nextId.current, respond }
        setQueue(current => [...current, dialog])
    }, [])

    const showAlert = React.useCallback((message: string) => {
        enqueue({ message, buttons: ['dialog.ok'], defaultId: 0, cancelId: 0 })
    }, [enqueue])

    React.useEffect(() => {
        const removeListener = window.Greenlight?.onAppDialog?.(request => {
            if(mainIds.current.has(request.id)) return
            mainIds.current.add(request.id)
            enqueue({
                message: '',
                messageParts: request.message,
                buttons: request.buttons,
                defaultId: request.defaultId,
                cancelId: request.cancelId,
            }, response => {
                mainIds.current.delete(request.id)
                window.Greenlight.respondAppDialog(request.id, response)
            })
        })
        return () => removeListener?.()
    }, [enqueue])

    React.useEffect(() => {
        const handleError = (event: PromiseRejectionEvent) => {
            console.error('Unhandled rejection (promise: ', event.promise, ', reason: ', event.reason, ').')
            const reason = event.reason
            showAlert(reason?.status
                ? 'HTTP Status: ' + reason.status + '\nPath:' + reason.url + '\n' + reason.body
                : String(reason))
        }
        window.addEventListener('unhandledrejection', handleError)
        return () => window.removeEventListener('unhandledrejection', handleError)
    }, [showAlert])

    const current = queue[0]
    function finish(response: number) {
        if(!current || handledId.current === current.queueId) return
        handledId.current = current.queueId
        setQueue(items => items.slice(1))
        current.respond?.(response)
    }

    return <AlertContext.Provider value={showAlert}>
        <DialogBusyContext.Provider value={queue.length > 0}>
            {children}
            {current && <Dialog key={current.queueId} message={current.messageParts
                ? current.messageParts.map(part => 'key' in part ? t(part.key) : part.text).join('')
                : current.message} onCancel={() => finish(current.cancelId)}>
                {current.buttons.map((label, index) =>
                    <button key={index} className={index === current.defaultId ? 'btn btn-primary' : 'btn'}
                        autoFocus={index === current.defaultId} onClick={() => finish(index)}>{t(label)}</button>,
                )}
            </Dialog>}
        </DialogBusyContext.Provider>
    </AlertContext.Provider>
}
