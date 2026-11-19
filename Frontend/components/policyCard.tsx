'use client';
import Image from "next/image";
import { usePathname } from 'next/navigation';

export function policyCard() {
    return (
        <div className="flex flex-1 flex-row">
            <div className="flex flex-col w-1/3">
                <Image
                    src="/evbl_logo.png"
                    alt="EVBL Index Logo"
                    width={80} height={80}
                    className="w-20 h-auto"
                />
            </div>
            <div className="flex flex-1 flex-col">
                Hello World
            </div>
        </div>
    );
}