import { Link } from "react-router-dom";
import type { Product } from "../mockData";
import { Star } from "lucide-react";

interface ProductCardProps {
    product: Product;
}

const ProductCard = ({ product }: ProductCardProps) => {
    const categoryLabel = [product.category1, product.category2].filter(Boolean).join(" > ");

    return (
        <div className="group border border-gray-200 rounded-xl overflow-hidden hover:shadow-lg transition-all duration-300 bg-white" data-testid={`product-card-${product.id}`} role="group" aria-label={`상품명: ${product.title}, 가격: ${product.price}원, 별점: ${product.rating}`}>
            <Link to={`/product/${product.id}`} className="block relative aspect-square overflow-hidden bg-gray-100" aria-label={`${product.title} 상세 보기`}>
                <img
                    src={product.thumbnail}
                    alt={product.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
            </Link>
            <div className="p-4">
                {categoryLabel && (
                    <div className="mb-2">
                        <span
                            className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600"
                            data-testid={`product-category-${product.id}`}
                        >
                            {categoryLabel}
                        </span>
                    </div>
                )}
                <Link to={`/product/${product.id}`}>
                    <h3 className="text-gray-900 font-medium mb-2 group-hover:text-[#03C75A] transition-colors leading-tight line-clamp-2 min-h-10">
                        {product.title}
                    </h3>
                </Link>
                <div className="font-extrabold text-xl mb-3 flex items-baseline gap-1">
                    {product.price.toLocaleString()}
                    <span className="text-base font-normal text-gray-700">원</span>
                </div>
                <div className="flex items-center gap-1.5 text-sm text-gray-500">
                    <Star className="w-4 h-4 fill-[#03C75A] text-[#03C75A]" />
                    <span className="font-semibold text-gray-700">{product.rating}</span>
                    <span>({product.reviewCount})</span>
                </div>
            </div>
        </div>
    );
};

export default ProductCard;
