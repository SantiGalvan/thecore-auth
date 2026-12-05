//* `item` is still accepted (Modal passes it) but has no effect on what renders (#135).
const ModalMain = ({ type, children, overrideStyle }) => {
    return (
        <>
            {
                type !== 'delete' &&
                <main className={overrideStyle || 'my-8 max-h-[600px] overflow-y-auto overflow-x-hidden'}>
                    {children}
                </main>
            }
        </>
    )
}

export default ModalMain;
