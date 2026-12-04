'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import { navItems } from '@/lib/navItems';
import { AdminButton } from './adminbutton';

export function NavBar() {
    const pathname = usePathname();
    const [activeSection, setActiveSection] = useState<string | null>(null);
    // Remember which page the mobile menu was opened on, so it closes by itself
    // whenever the route changes (no effect needed to reset it).
    const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
    const menuOpen = menuOpenPath === pathname;
    const menuId = useId();
    const toggleRef = useRef<HTMLButtonElement>(null);

    const closeMenu = () => setMenuOpenPath(null);

    // Escape closes the menu and hands focus back to the toggle button.
    useEffect(() => {
        if (!menuOpen) {
            return;
        }

        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMenuOpenPath(null);
                toggleRef.current?.focus();
            }
        };

        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [menuOpen]);

    // If the window grows past the mobile breakpoint (rotating a tablet, resizing
    // a browser), reset the menu so it isn't still "open" when shrinking again.
    useEffect(() => {
        const desktopQuery = window.matchMedia('(min-width: 64rem)');
        const closeOnDesktop = (event: MediaQueryListEvent) => {
            if (event.matches) {
                setMenuOpenPath(null);
            }
        };

        desktopQuery.addEventListener('change', closeOnDesktop);
        return () => desktopQuery.removeEventListener('change', closeOnDesktop);
    }, []);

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

    const renderLinks = (variant: 'bar' | 'menu') =>
        navItems.map(({ label, href }) => {
            const sectionId = href.startsWith('/#') ? href.slice(2) : null;
            const isActive = sectionId
                ? pathname === '/' && activeSection === sectionId
                : pathname === href && (href !== '/' || activeSection === null);
            const sizing = variant === 'menu'
                ? "flex min-h-12 items-center px-4 text-lg"
                : "px-3 py-2";
            const state = isActive
                ? (variant === 'menu' ? "bg-button-light font-semibold" : "bg-button-light")
                : (variant === 'menu' ? "active:bg-button-light" : "hover:bg-button-light");

            const link = (
                <Link
                    aria-current={isActive ? (sectionId ? "location" : "page") : undefined}
                    className={`rounded-lg ${sizing} ${state}`}
                    href={href}
                    key={href}
                    onClick={() => {
                        closeMenu();
                        if (pathname === '/' && (sectionId || href === '/')) {
                            setActiveSection(sectionId);
                        }
                    }}
                >
                    {label}
                </Link>
            );

            return variant === 'menu' ? <li key={href}>{link}</li> : link;
        });

    return (
        <nav aria-label="Primary" className="relative z-30 flex items-center gap-x-4 gap-y-2 lg:flex-wrap">
            <Link aria-hidden="true" className="block shrink-0" href="/" onClick={closeMenu} tabIndex={-1}>
                <Image src="/evbl_logo.png" alt="Electric Vehicle Battery Lifecycle Index home" width={80} height={80} className="h-auto w-12 lg:w-20" />
            </Link>

            {/* Desktop: links sit inline in the bar */}
            <div className="hidden min-w-0 flex-1 flex-wrap items-center gap-2 lg:flex">
                {renderLinks('bar')}
            </div>

            <AdminButton className="hidden px-3 py-2 lg:inline-block" />

            <div className="ml-auto flex items-center gap-1 lg:ml-0">
                <Show when="signed-out">
                    <SignInButton mode="modal">
                        <button className="min-h-11 rounded-lg px-3 py-2 hover:bg-button-light" type="button">
                            Sign in
                        </button>
                    </SignInButton>
                </Show>
                <Show when="signed-in">
                    <UserButton />
                </Show>

                {/* Mobile / tablet: hamburger toggle. `p-0!` is needed because the global
                    `button { padding }` rule is unlayered and would beat a plain utility. */}
                <button
                    aria-controls={menuId}
                    aria-expanded={menuOpen}
                    aria-label="Menu"
                    className="inline-flex size-11 items-center justify-center rounded-lg p-0! text-title aria-expanded:bg-button-light hover:bg-button-light lg:hidden"
                    onClick={() => setMenuOpenPath(menuOpen ? null : pathname)}
                    ref={toggleRef}
                    type="button"
                >
                    <span aria-hidden="true" className="relative block h-5 w-6">
                        <span className={`absolute left-0 h-0.5 w-6 rounded-full bg-current transition-all duration-200 motion-reduce:transition-none ${menuOpen ? "top-[9px] rotate-45" : "top-[2px]"}`} />
                        <span className={`absolute left-0 top-[9px] h-0.5 w-6 rounded-full bg-current transition-opacity duration-150 motion-reduce:transition-none ${menuOpen ? "opacity-0" : "opacity-100"}`} />
                        <span className={`absolute left-0 h-0.5 w-6 rounded-full bg-current transition-all duration-200 motion-reduce:transition-none ${menuOpen ? "top-[9px] -rotate-45" : "top-[16px]"}`} />
                    </span>
                </button>
            </div>

            {/* Tapping the dimmed page behind the open menu closes it */}
            {menuOpen && (
                <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-full h-dvh bg-black/30 lg:hidden"
                    onClick={closeMenu}
                />
            )}

            {/* Mobile / tablet: dropdown panel. Collapsing via grid-rows (0fr -> 1fr) animates
                to the content's natural height, and `invisible` keeps closed links out of the
                tab order and the accessibility tree. */}
            <div
                className={`absolute inset-x-0 top-full grid border-t border-lightest-green bg-white shadow-lg transition-[grid-template-rows,visibility] duration-200 motion-reduce:transition-none lg:hidden ${menuOpen ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"}`}
                id={menuId}
            >
                <div className="min-h-0 overflow-hidden">
                    <div className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain px-[clamp(1rem,2.5vw,2rem)] py-3">
                        <ul className="flex flex-col gap-1" role="list">
                            {renderLinks('menu')}
                        </ul>
                        <div className="mt-2 border-t border-lightest-green pt-2 empty:hidden">
                            <AdminButton className="flex min-h-12 items-center px-4 text-lg" />
                        </div>
                    </div>
                </div>
            </div>
        </nav>
    );
}
