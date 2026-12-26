import React from 'react'

interface DialogProps {
    message: string;
    onCancel: () => void;
    children: React.ReactNode;
}

export default function Dialog({ message, onCancel, children }: DialogProps) {
    const dialogRef = React.useRef<HTMLDialogElement>(null)
    const messageId = React.useId()

    React.useEffect(() => {
        const dialog = dialogRef.current
        dialog.showModal()
        return () => dialog.close()
    }, [])

    return (
        <dialog
            ref={dialogRef}
            className="app-dialog"
            aria-labelledby={messageId}
            onCancel={(event) => {
                event.preventDefault()
                onCancel()
            }}
        >
            <p id={messageId}>{message}</p>
            <div className="app-dialog-actions">{children}</div>
        </dialog>
    )
}
