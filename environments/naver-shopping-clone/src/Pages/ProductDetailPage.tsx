import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { products } from "../mockData";
import OptionSelector from "../Components/OptionSelector";
import { useCart } from "../Context/CartContext";

const ProductDetailPage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { addToCart } = useCart();

    const product = products.find((p) => p.id === id);

    const [selectedColor, setSelectedColor] = useState("");
    const [selectedStorage, setSelectedStorage] = useState("");
    const [quantity, setQuantity] = useState(1);

    if (!product) {
        return <div className="p-8 text-center text-gray-500 font-bold text-xl">상품을 찾을 수 없습니다.</div>;
    }

    const isColorRequired = product.options.color && product.options.color.length > 0;
    const isStorageRequired = product.options.storage && product.options.storage.length > 0;
    const categoryTrail = [product.category1, product.category2].filter(Boolean);

    const isAddToCartDisabled =
        (isColorRequired && !selectedColor) ||
        (isStorageRequired && !selectedStorage);

    const handleAddToCart = () => {
        if (isAddToCartDisabled) return;

        addToCart({
            id: `${product.id}-${selectedColor}-${selectedStorage}`,
            product,
            selectedColor,
            selectedStorage,
            quantity,
        });

        // Optional: show a toast or alert, here we just navigate to cart or stay
        alert("장바구니에 담겼습니다.");
        navigate("/cart");
    };

    return (
        <>
            <div className="flex flex-col lg:flex-row gap-10">
                <div className="lg:w-1/2 rounded-2xl overflow-hidden border border-gray-100 bg-gray-50 flex items-center justify-center aspect-square shadow-sm">
                    <img src={product.thumbnail} alt={product.title} className="max-w-full max-h-full object-cover p-8 mix-blend-multiply" />
                </div>

                <div className="lg:w-1/2 flex flex-col justify-start pt-4">
                    {categoryTrail.length > 0 && (
                        <div
                            className="mb-4 flex flex-wrap items-center gap-2 text-sm font-medium text-gray-500"
                            data-testid="product-category-trail"
                        >
                            {categoryTrail.map((category, index) => (
                                <span key={category} className="inline-flex items-center gap-2">
                                    {index > 0 && <span className="text-gray-300">{">"}</span>}
                                    <span>{category}</span>
                                </span>
                            ))}
                        </div>
                    )}
                    <h1 className="text-3xl font-bold text-gray-900 mb-4 leading-snug">{product.title}</h1>

                    <div className="text-4xl font-extrabold text-[#03C75A] mb-8 pb-8 border-b border-gray-200">
                        {product.price.toLocaleString()}<span className="text-2xl font-normal text-gray-600 ml-1">원</span>
                    </div>

                    <div className="flex-1 space-y-6">
                        {isColorRequired && (
                            <OptionSelector
                                label="기본 옵션"
                                options={product.options.color}
                                selectedOption={selectedColor}
                                onSelect={(color) => {
                                    setSelectedColor(color);
                                    if (isStorageRequired) setSelectedStorage("");
                                }}
                            />
                        )}
                        {isStorageRequired && (
                            <OptionSelector
                                label="추가 옵션"
                                options={product.options.storage}
                                selectedOption={selectedStorage}
                                onSelect={setSelectedStorage}
                                disabled={isColorRequired && !selectedColor}
                            />
                        )}
                    </div>

                    <div className="mt-8 flex items-center justify-between pt-6 border-t border-gray-100">
                        <span className="text-sm font-bold text-gray-700">수량</span>
                        <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden" data-testid="quantity-stepper">
                            <button
                                type="button"
                                className="w-10 h-10 text-xl text-gray-600 hover:bg-gray-100 disabled:text-gray-300 disabled:cursor-not-allowed"
                                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                disabled={quantity <= 1}
                                aria-label="수량 감소"
                                data-testid="quantity-decrease"
                            >
                                −
                            </button>
                            <input
                                type="number"
                                min={1}
                                value={quantity}
                                onChange={(e) => {
                                    const v = parseInt(e.target.value, 10);
                                    setQuantity(Number.isNaN(v) || v < 1 ? 1 : v);
                                }}
                                className="w-14 h-10 text-center font-bold text-gray-900 border-x border-gray-300 focus:outline-none"
                                aria-label="수량"
                                data-testid="quantity-input"
                            />
                            <button
                                type="button"
                                className="w-10 h-10 text-xl text-gray-600 hover:bg-gray-100"
                                onClick={() => setQuantity((q) => q + 1)}
                                aria-label="수량 증가"
                                data-testid="quantity-increase"
                            >
                                +
                            </button>
                        </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-lg">
                        <span className="font-bold text-gray-700">총 상품 금액</span>
                        <span className="font-extrabold text-[#03C75A]" data-testid="detail-total-price">
                            {(product.price * quantity).toLocaleString()}원
                        </span>
                    </div>

                    <div className="mt-6 flex gap-3">
                        <button
                            className="flex-1 py-4 px-6 rounded-xl font-bold text-white transition-transform active:scale-[0.98] disabled:bg-gray-300 disabled:cursor-not-allowed bg-[#03C75A] hover:bg-[#02A44B] shadow-lg shadow-green-100"
                            onClick={handleAddToCart}
                            disabled={isAddToCartDisabled}
                            data-testid="add-to-cart-btn"
                            aria-label="장바구니 담기"
                        >
                            장바구니 담기
                        </button>
                    </div>
                </div>
            </div>

            {/* Product Description */}
            {product.descriptionHTML && (
                <div className="mt-16 bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                    <h2 className="text-2xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-100">상품 상세설명</h2>
                    <div
                        className="prose max-w-none text-gray-700 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: product.descriptionHTML }}
                    />
                </div>
            )}

            {/* Reviews Section */}
            {product.reviews && product.reviews.length > 0 && (
                <div className="mt-12 bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-end justify-between mb-8 pb-4 border-b border-gray-100">
                        <h2 className="text-2xl font-bold text-gray-900">사용자 리뷰</h2>
                        <div className="text-lg font-bold text-gray-700">
                            <span className="text-yellow-400 mr-2">★</span>
                            {product.rating} <span className="text-sm font-normal text-gray-500">({product.reviewCount}건)</span>
                        </div>
                    </div>

                    <div className="space-y-6">
                        {product.reviews.map((review, index) => (
                            <div key={index} className="pb-6 border-b border-gray-50 last:border-0 last:pb-0">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="font-bold text-gray-900">{review.author}</div>
                                    <div className="text-sm text-gray-400">{review.date}</div>
                                </div>
                                <div className="flex text-yellow-400 mb-3 text-sm">
                                    {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
                                </div>
                                <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{review.content}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </>
    );
};

export default ProductDetailPage;
