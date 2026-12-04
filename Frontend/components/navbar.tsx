'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import { navItems } from '@/lib/navItems';
import { AdminButton } from './adminbutton';

export function NavBar() {
    const pathname = usePathname();
    const [activeSection, setActiveSection] = useState<string | null>(null);

    useEffect(() => {
        if (pathname !== '/') {
            return;
        }

        const updateActiveSection = () => {
            const navbarBottom = document
                .querySelector('nav[aria-label="Primary"]')
                ?.getBoundingClientRect().bottom ?? 0;
            const activationLine = window.innerHeight * 0.75;
            const visibleSections = ['objectives', 'partners']
                .map((id) => document.getElementById(id))
                .filter((section): section is HTMLElement => section !== null)
                .map((section) => ({
                    section,
                    bounds: section.getBoundingClientRect(),
                    heading: section.querySelector('h2')?.getBoundingClientRect(),
                }))
                .filter(({ bounds, heading }) =>
                    bounds.bottom > navbarBottom
                    && heading !== undefined
                    && heading.top <= activationLine
                    && heading.bottom > navbarBottom,
                );
            const active = visibleSections[visibleSections.length - 1];
            const activeId = active?.section.id ?? null;
            setActiveSection((current) => current === activeId ? current : activeId);
        };

        const observedSections = new Set<HTMLElement>();
        const sectionObserver = new IntersectionObserver(updateActiveSection);
        const observeSections = () => {
            let addedSection = false;
            for (const id of ['objectives', 'partners']) {
                const section = document.getElementById(id);
                if (section && !observedSections.has(section)) {
                    observedSections.add(section);
                    sectionObserver.observe(section);
                    addedSection = true;
                }
            }
            if (addedSection) {
                updateActiveSection();
            }
        };

        const content = document.getElementById('main-content') ?? document.body;
        const mutationObserver = new MutationObserver(observeSections);
        mutationObserver.observe(content, { childList: true, subtree: true });
        observeSections();

        window.addEventListener('scroll', updateActiveSection, { passive: true });
        document.addEventListener('scroll', updateActiveSection, { capture: true, passive: true });
        window.addEventListener('resize', updateActiveSection);
        updateActiveSection();

        return () => {
            window.removeEventListener('scroll', updateActiveSection);
            document.removeEventListener('scroll', updateActiveSection, true);
            window.removeEventListener('resize', updateActiveSection);
            mutationObserver.disconnect();
            sectionObserver.disconnect();
        };
    }, [pathname]);

    return (
        <nav aria-label="Primary" className="relative z-30 flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex shrink-0">
                    <Link href="/">
                        <Image src="/evbl_logo.png" alt="Electric Vehicle Battery Lifecycle Index home" width={80} height={80} className="w-20 h-auto" />
                    </Link>
                </div>

                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    {navItems.map(({ label, href }) => {
                        const sectionId = href.startsWith('/#') ? href.slice(2) : null;
                        const isActive = sectionId
                            ? pathname === '/' && activeSection === sectionId
                            : pathname === href && (href !== '/' || activeSection === null);
                        return (
                            <Link
                                aria-current={isActive ? (sectionId ? "location" : "page") : undefined}
                                className={`rounded-lg px-3 py-2 ${isActive ? "bg-button-light" : "hover:bg-button-light"}`}
                                href={href}
                                key={href}
                                onClick={() => {
                                    if (pathname === '/' && (sectionId || href === '/')) {
                                        setActiveSection(sectionId);
                                    }
                                }}
                            >
                                {label}
                            </Link>
                        );
                    })}
                </div>

                <AdminButton />
                <Show when="signed-out">
                    <SignInButton mode="modal">
                        <button className="rounded-lg px-3 py-2 hover:bg-button-light" type="button">
                            Sign in
                        </button>
                    </SignInButton>
                </Show>
                <Show when="signed-in">
                    <UserButton />
                </Show>
        </nav>
    );
}
