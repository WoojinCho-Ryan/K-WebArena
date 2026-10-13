import type { ReactNode } from "react";
import Header from "./Header";
import LNB from "./LNB";

const MainLayout = ({ children }: { children: ReactNode }) => {
    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <Header />
            <div className="flex-1 max-w-7xl mx-auto w-full flex">
                <LNB />
                <main className="flex-1 p-8 bg-white" data-testid="main-content">
                    {children}
                </main>
            </div>
        </div>
    );
};

export default MainLayout;
