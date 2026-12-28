const LogoLoader = ({ sizeContainer, Logo, spinnerColor }) => {

    return (
        <div className={`relative ${sizeContainer ? sizeContainer : 'h-60 w-60'}`}>
            {/* SPINNER CIRCOLARE */}
            <svg aria-hidden="true" className="logo-loader-ring absolute inset-0 w-full h-full animate-spin-slow z-10" viewBox="0 0 100 100">
                <circle
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    stroke={spinnerColor || "#60A5FA"}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray="280"
                    strokeDashoffset="210"
                />
            </svg>

            {/* LOGO: opzionale, senza viene mostrato solo l'anello */}
            {Logo && (
                <figure className="logo-loader-logo h-full w-full rounded-full overflow-hidden relative">
                    {/* object-contain: un logo PNG o JPG largo non si deforma. */}
                    <Logo className="h-full w-full object-contain" />
                </figure>
            )}
        </div>
    )
}

export default LogoLoader;