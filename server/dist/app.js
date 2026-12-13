"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const path_1 = __importDefault(require("path"));
const env_js_1 = require("./config/env.js");
const error_middleware_js_1 = require("./middlewares/error.middleware.js");
const auth_middleware_js_1 = require("./middlewares/auth.middleware.js");
// استيراد الـ Routes
const auth_routes_js_1 = __importDefault(require("./modules/auth/auth.routes.js"));
const finance_routes_js_1 = __importDefault(require("./modules/finance/finance.routes.js"));
const fleet_routes_js_1 = __importDefault(require("./modules/fleet/fleet.routes.js"));
const rfq_routes_js_1 = __importDefault(require("./modules/rfq/rfq.routes.js"));
const shipments_routes_js_1 = __importDefault(require("./modules/shipments/shipments.routes.js"));
const documents_routes_js_1 = __importDefault(require("./modules/documents/documents.routes.js"));
const admin_routes_js_1 = __importDefault(require("./modules/admin/admin.routes.js"));
const calculator_routes_js_1 = __importDefault(require("./modules/calculator/calculator.routes.js"));
const notifications_routes_js_1 = __importDefault(require("./modules/notifications/notifications.routes.js"));
const reviews_routes_js_1 = __importDefault(require("./modules/reviews/reviews.routes.js"));
const app = (0, express_1.default)();
// 1. حماية وتأمين الرؤوس (Security Headers)
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
// 2. ضبط الـ CORS مع النطاقات المعتمدة لمنصة ميناء فقط
app.use((0, cors_1.default)({
    origin(origin, callback) {
        if (!origin || env_js_1.ENV.ALLOWED_ORIGINS.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
}));
// 3. محدد معدل الطلبات (Rate Limiting) لمنع الهجمات
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    message: { success: false, message: 'تجاوزت الحد المسموح من الطلبات، يرجى المحاولة لاحقاً' },
});
app.use(limiter);
// 4. معالجة الـ JSON والـ URL-Encoded
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
// 5. الصور الشخصية متاحة للعرض، بينما باقي المرفقات والمستندات محمية بالمصادقة
const uploadsPath = path_1.default.resolve(process.cwd(), env_js_1.ENV.UPLOAD_DIR);
const avatarsUploadsPath = path_1.default.resolve(uploadsPath, 'avatars');
app.use('/uploads/avatars', express_1.default.static(avatarsUploadsPath));
app.use('/api/v1/uploads/avatars', express_1.default.static(avatarsUploadsPath));
app.use('/uploads', auth_middleware_js_1.authenticate, express_1.default.static(uploadsPath));
app.use('/api/v1/uploads', auth_middleware_js_1.authenticate, express_1.default.static(uploadsPath));
// 6. فحص صحة الخادم (Health Check)
app.get('/api/health', (_req, res) => {
    res.json({
        status: 'online',
        platform: 'Meynaa Smart Logistics API',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
    });
});
// 7. تسجيل المسارات (API Routes v1)
app.use('/api/v1/auth', auth_routes_js_1.default);
app.use('/api/v1/finance', finance_routes_js_1.default);
app.use('/api/v1/fleet', fleet_routes_js_1.default);
app.use('/api/v1/rfq', rfq_routes_js_1.default);
app.use('/api/v1/shipments', shipments_routes_js_1.default);
app.use('/api/v1/documents', documents_routes_js_1.default);
app.use('/api/v1/admin', admin_routes_js_1.default);
app.use('/api/v1/calculator', calculator_routes_js_1.default);
app.use('/api/v1/notifications', notifications_routes_js_1.default);
app.use('/api/v1/reviews', reviews_routes_js_1.default);
// 8. معالج الأخطاء المركزي
app.use(error_middleware_js_1.errorHandler);
exports.default = app;
