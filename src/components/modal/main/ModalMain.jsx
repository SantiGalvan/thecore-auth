const ModalMain = ({ type, children, item, overrideStyle }) => {
    return (
        <>
            {
                type !== 'delete' &&
                <main className={overrideStyle || 'my-8 max-h-[600px] overflow-y-auto overflow-x-hidden'}>

                    {/* Inside the type !== 'delete' guard this condition is never true: the error cannot render (#135). */}
                    {/* v8 ignore start -- @preserve */}
                    {type === 'delete' && !item ?
                        (
                            <div className="text-red-600 font-semibold">Errore: nessun item selezionato per l&apos;operazione.</div>
                        )
                        :
                        (children)
                    }
                    {/* v8 ignore stop -- @preserve */}

                </main>
            }
        </>
    )
}

export default ModalMain;