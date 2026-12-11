//* `item` è ancora accettato (Modal lo passa) ma non ha effetto su ciò che viene renderizzato (#135).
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
