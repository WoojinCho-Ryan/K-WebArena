import { Link } from "react-router-dom";

const categories = [
    "디지털/가전",
    "패션의류/잡화",
    "뷰티/미용",
    "식품",
    "생활/인테리어",
];

const LNB = () => {
    return (
        <nav className="w-56 border-r border-gray-200 bg-white min-h-screen px-4 py-6 flex-shrink-0" aria-label="카테고리 네비게이션">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4 pl-2">카테고리</h2>
            <ul className="space-y-1">
                <li>
                    <Link
                        to="/"
                        className="block px-2 py-2 text-sm text-gray-600 hover:text-[#03C75A] hover:bg-gray-50 rounded-lg transition-colors font-medium cursor-pointer"
                        data-testid="category-link-전체"
                    >
                        전체 상품
                    </Link>
                </li>
                {categories.map((category) => {
                    // category 값은 mockData의 category1과 정확히 일치하므로 전체 이름을 그대로 넘긴다.
                    // (예전엔 `category.split('/')[0]`로 "생활"만 넘겨 "디지털/가전 > 생활가전"의
                    //  category2 "생활가전"에 오염되어 엉뚱한 상품이 섞여 나오는 버그가 있었다.)
                    return (
                        <li key={category}>
                            <Link
                                to={`/?category=${encodeURIComponent(category)}`}
                                className="block px-2 py-2 text-sm text-gray-600 hover:text-[#03C75A] hover:bg-gray-50 rounded-lg transition-colors font-medium cursor-pointer"
                                data-testid={`category-link-${category.replace(/\//g, "-")}`}
                            >
                                {category}
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </nav>
    );
};

export default LNB;