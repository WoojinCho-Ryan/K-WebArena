import { useState, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { products } from "../mockData";
import ProductCard from "../Components/ProductCard";

type SortKey = "rating_desc" | "price_asc" | "price_desc" | "review_desc";

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
    { value: "rating_desc", label: "별점 높은순" },
    { value: "price_asc", label: "가격 낮은순" },
    { value: "price_desc", label: "가격 높은순" },
    { value: "review_desc", label: "리뷰 많은순" },
];

const SearchPage = () => {
    const location = useLocation();
    const queryParams = new URLSearchParams(location.search);
    const searchQuery = queryParams.get("q") || "";
    const categoryQuery = queryParams.get("category") || "";

    const [sort, setSort] = useState<SortKey>("rating_desc");
    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");

    const filteredProducts = useMemo(() => {
        const min = minPrice !== "" ? parseInt(minPrice, 10) : null;
        const max = maxPrice !== "" ? parseInt(maxPrice, 10) : null;

        return products
            .filter((product) => {
                const matchesSearch = searchQuery
                    ? product.title.toLowerCase().includes(searchQuery.toLowerCase())
                    : true;
                const matchesCategory = categoryQuery
                    ? ((product.category1 && product.category1.includes(categoryQuery)) ||
                       (product.category2 && product.category2.includes(categoryQuery)))
                    : true;
                const matchesMin = min !== null ? product.price >= min : true;
                const matchesMax = max !== null ? product.price <= max : true;
                return matchesSearch && matchesCategory && matchesMin && matchesMax;
            })
            .sort((a, b) => {
                if (sort === "price_asc") return a.price - b.price;
                if (sort === "price_desc") return b.price - a.price;
                if (sort === "review_desc") return b.reviewCount - a.reviewCount;
                return b.rating - a.rating;
            });
    }, [searchQuery, categoryQuery, sort, minPrice, maxPrice]);

    const titleParts = [];
    if (categoryQuery) titleParts.push(`카테고리: ${categoryQuery}`);
    if (searchQuery) titleParts.push(`검색어: "${searchQuery}"`);
    const pageTitle = titleParts.length > 0 ? titleParts.join(" / ") : "전체 상품";

    return (
        <div>
            {/* Filter / Sort Bar */}
            <div className="flex flex-wrap items-center gap-3 mb-6 pb-4 border-b border-gray-200" data-testid="filter-bar">
                <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    className="h-9 px-3 rounded-lg border border-gray-300 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#03C75A] bg-white"
                    aria-label="정렬 기준"
                    data-testid="sort-select"
                >
                    {SORT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                </select>

                <div className="flex items-center gap-1">
                    <input
                        type="number"
                        value={minPrice}
                        onChange={(e) => setMinPrice(e.target.value)}
                        placeholder="최저가"
                        min={0}
                        className="w-28 h-9 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#03C75A]"
                        aria-label="최저 가격"
                        data-testid="min-price-input"
                    />
                    <span className="text-gray-400 text-sm">~</span>
                    <input
                        type="number"
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value)}
                        placeholder="최고가"
                        min={0}
                        className="w-28 h-9 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#03C75A]"
                        aria-label="최고 가격"
                        data-testid="max-price-input"
                    />
                    {(minPrice || maxPrice) && (
                        <button
                            onClick={() => { setMinPrice(""); setMaxPrice(""); }}
                            className="h-9 px-3 text-sm text-gray-500 hover:text-red-500 border border-gray-300 rounded-lg"
                            data-testid="clear-price-filter"
                        >
                            초기화
                        </button>
                    )}
                </div>
            </div>

            <h1 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <span className="text-[#03C75A]">{pageTitle}</span>
                <span className="text-lg font-normal text-gray-500">({filteredProducts.length}개)</span>
            </h1>

            {filteredProducts.length === 0 ? (
                <div className="text-center py-20 text-gray-500 font-medium text-lg">
                    조건에 맞는 상품이 없습니다.
                </div>
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6" data-testid="product-grid">
                    {filteredProducts.map((product) => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </div>
            )}
        </div>
    );
};

export default SearchPage;
