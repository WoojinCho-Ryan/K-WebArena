(function () {
    const PRODUCT_OVERRIDES_KEY = 'smartstoreProductOverridesV2';
    const PRODUCT_NEW_KEY = 'smartstoreNewProductsV2';
    const QNA_OVERRIDES_KEY = 'smartstoreQnaOverridesV2';
    const AUDIT_STATE_KEY = 'smartstoreAuditStateV1';

    const CATEGORY_TREE = {
        '디지털/가전': {
            '음향가전': {
                '블루투스셋': ['블루투스이어폰/이어셋', '블루투스헤드폰', '블루투스스피커'],
            },
            '휴대폰액세서리': {
                '케이스': ['하드케이스', '젤리케이스', '범퍼케이스'],
                '보호필름': ['강화유리', '일반필름'],
            },
            '주변기기': {
                '마우스/키보드': ['마우스', '키보드'],
                '충전기/케이블': ['케이블', '충전기'],
            },
            '모니터': {
                '일반모니터': ['24인치', '27인치', '32인치'],
            },
        },
        '패션의류': {
            '여성의류': {
                '원피스': ['미니원피스', '롱원피스'],
                '팬츠': ['데님팬츠', '슬랙스'],
            },
            '남성의류': {
                '팬츠': ['데님팬츠', '슬랙스'],
                '상의': ['티셔츠', '셔츠'],
            },
        },
        '패션잡화': {
            '여성가방': {
                '크로스백': ['미니크로스백', '데일리크로스백'],
                '숄더백': ['가죽숄더백', '캔버스숄더백'],
            },
            '남성가방': {
                '크로스백': ['슬링백', '캐주얼크로스백'],
                '백팩': ['데일리백팩', '비즈니스백팩'],
            },
        },
        '식품': {
            '음료': {
                '탄산수': ['레몬', '플레인', '라임'],
                '커피': ['원액', '원두', '드립백'],
            },
            '건강식품': {
                '견과류': ['혼합견과', '아몬드'],
                '영양제': ['비타민', '오메가3'],
            },
        },
        '가구/인테리어': {
            '수납가구': {
                '바구니': ['라탄바구니', '패브릭바구니'],
            },
            '주방가구': {
                '주방수납': ['양념통', '선반'],
            },
        },
        '화장품/미용': {
            '메이크업': {
                '립메이크업': ['립스틱', '틴트'],
            },
            '스킨케어': {
                '기초세트': ['세트상품'],
            },
        },
        '스포츠/레저': {
            '스포츠의류': {
                '상의': ['반팔티', '긴팔티'],
            },
            '운동화': {
                '런닝화': ['러닝화'],
            },
        },
    };

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function safeParse(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return fallback;
            return JSON.parse(raw);
        } catch (error) {
            return fallback;
        }
    }

    function safeSet(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function extractProductId(item, index) {
        const link = item && item.metadata && item.metadata.naver_link ? item.metadata.naver_link : '';
        const match = link.match(/products\/(\d+)/);
        if (match) return match[1];
        return `S${String(index + 1).padStart(8, '0')}`;
    }

    function deriveBrand(title) {
        if (!title) return '';
        const [brand] = title.trim().split(/\s+/);
        return brand || '';
    }

    function inferInitialState(title) {
        const seed = (title || '').length * 7;
        if (seed % 100 < 10) {
            return { saleStatus: '품절', displayStatus: '전시중', stock: 0 };
        }
        if (seed % 100 < 15) {
            return { saleStatus: '판매중지', displayStatus: '전시중', stock: 999 };
        }
        return { saleStatus: '판매중', displayStatus: '전시중', stock: 999 };
    }

    function normalizeOptionDetail(detail) {
        return {
            value: detail && detail.value ? String(detail.value).trim() : '',
            priceDelta: Number(detail && detail.priceDelta ? detail.priceDelta : 0),
            stock: Number(detail && detail.stock !== undefined ? detail.stock : 999),
            status: detail && detail.status ? detail.status : '정상',
        };
    }

    function buildOptionDetails(product) {
        if (Array.isArray(product.optionDetails) && product.optionDetails.length) {
            return product.optionDetails.map(normalizeOptionDetail).filter((option) => option.value);
        }
        if (Array.isArray(product.options) && product.options.length) {
            return product.options
                .map((value) => normalizeOptionDetail({ value, stock: product.stock, status: product.stock === 0 ? '품절' : '정상' }))
                .filter((option) => option.value);
        }
        return [];
    }

    function normalizeBaseProduct(item, index) {
        const title = item.synthetic_title || item.original_title || `상품 ${index + 1}`;
        const initialState = inferInitialState(title);
        const reviews = Array.isArray(item.reviews) ? item.reviews : [];
        const optionDetails = buildOptionDetails({
            options: Array.isArray(item.options) ? item.options : [],
            stock: initialState.stock,
        });

        return {
            productId: extractProductId(item, index),
            sourceIndex: index,
            title,
            brand: item.brand || deriveBrand(title),
            manufacturer: item.manufacturer || '',
            price: Number(item.price) || 0,
            saleStatus: initialState.saleStatus,
            displayStatus: initialState.displayStatus,
            stock: item._stock !== undefined ? Number(item._stock) : initialState.stock,
            category1: item.category1 || '',
            category2: item.category2 || '',
            category3: item.category3 || '',
            category4: item.category4 || '',
            optionName: item.optionName || '옵션',
            optionDetails,
            options: optionDetails.map((option) => option.value),
            summaryText: item.summaryText || '',
            descriptionHtml: item.description_html || '',
            imageUrl: item && item.metadata ? item.metadata.naver_image || '' : '',
            mallName: item && item.metadata ? item.metadata.naver_mallName || '' : '',
            reviewCount: item.reviewCount !== undefined ? Number(item.reviewCount) : reviews.length,
            reviewAverage: item.reviewAverage !== undefined ? Number(item.reviewAverage) : (reviews.length
                ? Number((reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length).toFixed(1))
                : 0),
            reviews,
            discountAmount: 0,
            discountEndDate: '',
            registeredAt: item.registeredAt || '2026-03-01',
            isNew: false,
        };
    }

    function normalizeStoredProduct(item) {
        const optionDetails = buildOptionDetails(item);
        const reviews = Array.isArray(item.reviews) ? item.reviews : [];
        return {
            productId: item.productId,
            sourceIndex: item.sourceIndex !== undefined ? item.sourceIndex : null,
            title: item.title || '',
            brand: item.brand || deriveBrand(item.title || ''),
            manufacturer: item.manufacturer || '',
            price: Number(item.price) || 0,
            saleStatus: item.saleStatus || '판매중',
            displayStatus: item.displayStatus || '전시중',
            stock: Number(item.stock !== undefined ? item.stock : 999),
            category1: item.category1 || '',
            category2: item.category2 || '',
            category3: item.category3 || '',
            category4: item.category4 || '',
            optionName: item.optionName || '옵션',
            optionDetails,
            options: optionDetails.map((option) => option.value),
            summaryText: item.summaryText || '',
            descriptionHtml: item.descriptionHtml || '',
            imageUrl: item.imageUrl || '',
            mallName: item.mallName || '',
            reviewCount: item.reviewCount !== undefined ? Number(item.reviewCount) : reviews.length,
            reviewAverage: item.reviewAverage !== undefined ? Number(item.reviewAverage) : (reviews.length
                ? Number((reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length).toFixed(1))
                : 0),
            reviews,
            discountAmount: Number(item.discountAmount || 0),
            discountEndDate: item.discountEndDate || '',
            registeredAt: item.registeredAt || new Date().toISOString().slice(0, 10),
            isNew: Boolean(item.isNew),
        };
    }

    function getBaseProducts() {
        const raw = typeof windowProducts !== 'undefined' && Array.isArray(windowProducts) ? windowProducts : [];
        return raw.map((item, index) => normalizeBaseProduct(item, index));
    }

    function getProductOverrides() {
        return safeParse(PRODUCT_OVERRIDES_KEY, {});
    }

    function saveProductOverrides(overrides) {
        safeSet(PRODUCT_OVERRIDES_KEY, overrides);
    }

    function getNewProducts() {
        return safeParse(PRODUCT_NEW_KEY, []).map(normalizeStoredProduct);
    }

    function saveNewProducts(products) {
        safeSet(PRODUCT_NEW_KEY, products);
    }

    function mergeProduct(baseProduct, override) {
        if (!override) return clone(baseProduct);
        return normalizeStoredProduct({
            ...baseProduct,
            ...override,
            productId: baseProduct.productId,
            sourceIndex: baseProduct.sourceIndex,
            reviews: override.reviews || baseProduct.reviews,
        });
    }

    function getAllProducts() {
        const baseProducts = getBaseProducts();
        const overrides = getProductOverrides();
        const mergedBase = baseProducts.map((product) => mergeProduct(product, overrides[product.productId]));
        const newProducts = getNewProducts()
            .map((product) => normalizeStoredProduct({ ...product, isNew: true }))
            .sort((a, b) => String(b.registeredAt).localeCompare(String(a.registeredAt)));
        return [...newProducts, ...mergedBase];
    }

    function getProductById(productId) {
        if (!productId) return null;
        return getAllProducts().find((product) => product.productId === productId) || null;
    }

    function findProductByTitle(title) {
        if (!title) return null;
        return getAllProducts().find((product) => product.title === title) || null;
    }

    function createProductDraft(input) {
        const normalized = normalizeStoredProduct({
            ...input,
            isNew: Boolean(input.isNew),
        });
        normalized.options = normalized.optionDetails.map((option) => option.value);
        normalized.reviewCount = normalized.reviews.length || normalized.reviewCount;
        normalized.reviewAverage = normalized.reviews.length
            ? Number((normalized.reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / normalized.reviews.length).toFixed(1))
            : normalized.reviewAverage;
        return normalized;
    }

    function saveProduct(productInput) {
        const product = createProductDraft(productInput);
        const baseProduct = getBaseProducts().find((item) => item.productId === product.productId);

        if (baseProduct) {
            const overrides = getProductOverrides();
            overrides[product.productId] = product;
            saveProductOverrides(overrides);
            saveAuditState();
            return product;
        }

        const newProducts = getNewProducts();
        const existingIndex = newProducts.findIndex((item) => item.productId === product.productId);
        if (existingIndex >= 0) {
            newProducts[existingIndex] = product;
        } else {
            newProducts.unshift(product);
        }
        saveNewProducts(newProducts);
        saveAuditState();
        return product;
    }

    function createEmptyProduct() {
        const today = new Date().toISOString().slice(0, 10);
        return {
            productId: `LOCAL_${Date.now()}`,
            sourceIndex: null,
            title: '',
            brand: '',
            manufacturer: '',
            price: 0,
            saleStatus: '판매중',
            displayStatus: '전시중',
            stock: 999,
            category1: '',
            category2: '',
            category3: '',
            category4: '',
            optionName: '옵션',
            optionDetails: [],
            options: [],
            summaryText: '',
            descriptionHtml: '',
            imageUrl: '',
            mallName: '',
            reviewCount: 0,
            reviewAverage: 0,
            reviews: [],
            discountAmount: 0,
            discountEndDate: '',
            registeredAt: today,
            isNew: true,
        };
    }

    function currentStatus(product) {
        if (product.displayStatus === '전시중지') {
            return { label: '전시중지', color: '#6b7280' };
        }
        if (product.saleStatus === '품절') {
            return { label: '품절', color: '#ef4444' };
        }
        if (product.saleStatus === '판매중지') {
            return { label: '판매중지', color: '#9ca3af' };
        }
        return { label: '판매중', color: 'var(--primary-color)' };
    }

    function optionSummary(product) {
        if (!product.optionDetails.length) return '옵션 없음';
        return product.optionDetails.map((option) => option.value).join(', ');
    }

    function matchesCategory(product, filters) {
        if (filters.category1 && product.category1 !== filters.category1) return false;
        if (filters.category2 && product.category2 !== filters.category2) return false;
        if (filters.category3 && product.category3 !== filters.category3) return false;
        if (filters.category4 && product.category4 !== filters.category4) return false;
        return true;
    }

    function matchesStatuses(product, statuses) {
        if (!statuses || !statuses.length) return true;
        const visibleStatus = currentStatus(product).label;
        return statuses.includes(visibleStatus);
    }

    function searchProducts(filters) {
        const keyword = filters && filters.keyword ? filters.keyword.trim().toLowerCase() : '';
        const searchType = filters && filters.searchType ? filters.searchType : 'product_name';
        const statuses = filters && Array.isArray(filters.statuses) ? filters.statuses : [];
        const sort = filters && filters.sort ? filters.sort : 'latest';

        const products = getAllProducts()
            .filter((product) => matchesCategory(product, filters || {}))
            .filter((product) => matchesStatuses(product, statuses))
            .filter((product) => {
                if (!keyword) return true;
                if (searchType === 'product_number') {
                    return product.productId.toLowerCase().includes(keyword);
                }
                if (searchType === 'brand') {
                    return (product.brand || '').toLowerCase().includes(keyword);
                }
                return product.title.toLowerCase().includes(keyword);
            });

        const sorted = [...products];
        sorted.sort((a, b) => {
            if (sort === 'price_desc') return b.price - a.price;
            if (sort === 'price_asc') return a.price - b.price;
            if (sort === 'reviews_desc') return b.reviewCount - a.reviewCount;
            if (sort === 'rating_desc') return b.reviewAverage - a.reviewAverage;
            if (sort === 'title_asc') return a.title.localeCompare(b.title, 'ko');
            return String(b.registeredAt).localeCompare(String(a.registeredAt));
        });
        return sorted;
    }

    function updateProductsStatus(productIds, updates) {
        productIds.forEach((productId) => {
            const product = getProductById(productId);
            if (!product) return;
            saveProduct({
                ...product,
                ...updates,
            });
        });
    }

    function getQnaOverrides() {
        return safeParse(QNA_OVERRIDES_KEY, {});
    }

    function saveQnaOverrides(overrides) {
        safeSet(QNA_OVERRIDES_KEY, overrides);
    }

    function saveAuditState() {
        safeSet(AUDIT_STATE_KEY, {
            products: getAllProducts(),
            inquiries: getInquiries(),
        });
    }

    function getInquiries() {
        const baseProducts = getBaseProducts();
        const overrides = getQnaOverrides();
        const baseQna = typeof mockQnA !== 'undefined' && Array.isArray(mockQnA) ? mockQnA : [];

        return baseQna.map((item) => {
            const baseProduct = baseProducts[item.product_idx] || findProductByTitle(item.product_name);
            const currentProduct = baseProduct ? getProductById(baseProduct.productId) : null;
            const override = overrides[item.inquiry_id] || {};

            return {
                ...item,
                ...override,
                productId: currentProduct ? currentProduct.productId : '',
                product_name: currentProduct ? currentProduct.title : item.product_name,
                status: override.status || item.status,
                reply: override.reply !== undefined ? override.reply : item.reply,
            };
        });
    }

    function saveInquiryReply(inquiryId, reply) {
        const overrides = getQnaOverrides();
        overrides[inquiryId] = {
            ...(overrides[inquiryId] || {}),
            status: '답변완료',
            reply,
        };
        saveQnaOverrides(overrides);
        saveAuditState();
    }

    function getWaitInquiryCount() {
        return getInquiries().filter((item) => item.status === '답변대기').length;
    }

    function getCategoryChildren(levels) {
        const [category1, category2, category3] = levels;
        if (!category1) return Object.keys(CATEGORY_TREE);
        if (!category2) return Object.keys(CATEGORY_TREE[category1] || {});
        if (!category3) return Object.keys((CATEGORY_TREE[category1] || {})[category2] || {});
        return ((CATEGORY_TREE[category1] || {})[category2] || {})[category3] || [];
    }

    window.smartstoreStore = {
        AUDIT_STATE_KEY,
        CATEGORY_TREE,
        createEmptyProduct,
        currentStatus,
        findProductByTitle,
        getAllProducts,
        getCategoryChildren,
        getInquiries,
        getProductById,
        getWaitInquiryCount,
        optionSummary,
        saveInquiryReply,
        saveProduct,
        searchProducts,
        updateProductsStatus,
    };
    saveAuditState();
})();
