import React from 'react';

interface SectionProps {
    id?: string;
    children?: React.ReactNode;
    footer?: React.ReactNode;
}

export default function Section({ id, children, footer }: SectionProps) {
    const isHero = id === 'beranda';
    const paddingClass = isHero
        ? 'pt-24 sm:pt-32 lg:pt-36 pb-6 sm:pb-8 md:min-h-screen md:justify-center scroll-mt-0'
        : footer
            ? 'pt-6 sm:pt-8 pb-0 scroll-mt-16 sm:scroll-mt-20'
            : 'py-6 sm:py-8 scroll-mt-16 sm:scroll-mt-20';

    return (
        <section
            id={id}
            className={`flex flex-col ${paddingClass}`}
        >
            <div className="mx-auto flex w-full max-w-6xl lg:max-w-[1260px] flex-col px-4 sm:px-6 lg:px-8">
                {children}
            </div>
            {footer && <div className="mt-12 sm:mt-16 lg:mt-20">{footer}</div>}
        </section>
    )
}