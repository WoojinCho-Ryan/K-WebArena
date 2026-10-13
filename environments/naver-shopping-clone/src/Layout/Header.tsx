import { ShoppingCart, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { useCart } from "../Context/CartContext";

const Header = () => {
    const { cart } = useCart();
    const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

    return (
        <header className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
                <Link to="/" className="text-2xl font-black text-[#03C75A] tracking-tighter" aria-label="Naver Shopping Logo">
                    NAVER 쇼핑
                </Link>
                <form
                    className="flex-1 max-w-2xl mx-8 relative"
                    onSubmit={(e) => {
                        e.preventDefault();
                        const q = e.currentTarget.searchQuery.value;
                        if (q.trim()) {
                            window.location.href = `/?q=${encodeURIComponent(q)}`;
                        } else {
                            window.location.href = `/`;
                        }
                    }}
                >
                    <input
                        type="text"
                        name="searchQuery"
                        placeholder="찾고 싶은 상품을 검색해 보세요"
                        className="w-full h-11 pl-4 pr-12 rounded-full border-2 border-[#03C75A] focus:outline-none focus:ring-0 text-base"
                        aria-label="상품 검색 입력"
                        data-testid="search-input"
                    />
                    <button
                        type="submit"
                        className="absolute right-2 top-1.5 p-2 text-[#03C75A] hover:bg-gray-100 rounded-full"
                        aria-label="검색 버튼"
                        data-testid="search-btn"
                    >
                        <Search className="w-5 h-5" />
                    </button>
                </form>
                <Link
                    to="/cart"
                    className="relative p-2 text-gray-700 hover:text-[#03C75A] transition-colors"
                    aria-label="장바구니 페이지로 이동"
                    data-testid="nav-cart-btn"
                >
                    <ShoppingCart className="w-7 h-7" />
                    {totalItems > 0 && (
                        <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full">
                            {totalItems}
                        </span>
                    )}
                </Link>
            </div>
        </header>
    );
};

export default Header;
