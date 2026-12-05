'use client';

import Image from "next/image";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navItems } from '@/lib/navItems';

const footerLinks = navItems.filter(({ href }) => href !== "/");

const footerLinkClass = "inline-flex min-h-11 items-center sm:min-h-8 rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500";

export function Footer() {
    const pathname = usePathname();
    return (
        <footer>
            {/* The footer element itself is forced to flex-row by globals.css, so the
                responsive layout lives on this inner wrapper. */}
            <div className="flex w-full flex-col gap-6 sm:flex-row sm:flex-wrap sm:items-start">
                <Image src="/evbl_logo.png" alt="" width={80} height={80} className="h-auto w-16 sm:w-20" />
                <div className="grid grid-cols-2 gap-x-6 gap-y-1 sm:flex sm:w-auto sm:flex-col">
                    {footerLinks.map(({ label, href }) => (
                        <Link aria-current={pathname === href ? "page" : undefined} className={footerLinkClass} key={href} href={href}>
                            {label}
                        </Link>
                    ))}
                    <Link aria-current={pathname === "/bookmarks" ? "page" : undefined} className={footerLinkClass} href="/bookmarks">Bookmarks</Link>
                    <Link aria-current={pathname === "/accessibility" ? "page" : undefined} className={footerLinkClass} href="/accessibility">Accessibility</Link>
                    <Link aria-current={pathname === "/privacy" ? "page" : undefined} className={footerLinkClass} href="/privacy">Privacy Policy</Link>
                    <Link aria-current={pathname === "/terms" ? "page" : undefined} className={footerLinkClass} href="/terms">Terms of Service</Link>
                    <a className={footerLinkClass} href="https://github.com/peiyuxs/evbl" target="_blank" rel="noopener noreferrer">GitHub</a>
                </div>
                <div className="flex flex-col gap-2 sm:ml-auto sm:min-w-0 sm:flex-1 sm:items-stretch sm:text-right">
                    <h3 className="font-semibold text-title">
                        Electric Vehicle Battery Lifecycle Index
                    </h3>
                    <p className="text-xs">2026 &nbsp;&copy;&nbsp;
                        New Jersey Institute of Technology
                        Department of Chemistry and Environmental Science
                    </p>
                </div>
            </div>
        </footer>
    );
}
