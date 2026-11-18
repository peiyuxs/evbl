export default function Footer() {
    return (
        <nav>
            <div className="flex flex-auto flex-col w-1/5">
                <img src="/evbl_logo.png" width="80px" height="auto" />
            </div>
            <div className="flex flex-auto flex-row w-auto gap-10 justify-end-safe">
                <p className="text-xs">2026 &nbsp;&copy;&nbsp; 
                    New Jersey Institute of Technology 
                    Department of Chemistry, Sustainability, and the Circular Economy</p>
            </div>
        </nav>
    );
}