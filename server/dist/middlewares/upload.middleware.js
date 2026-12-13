"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadAvatar = exports.uploadReceipt = exports.avatarsUploadDir = void 0;
exports.removeAvatarFileSafely = removeAvatarFileSafely;
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const env_js_1 = require("../config/env.js");
// ضمان وجود مجلد الرفع الأساسي ومجلد الصور الشخصية
const uploadDir = path_1.default.resolve(process.cwd(), env_js_1.ENV.UPLOAD_DIR);
exports.avatarsUploadDir = path_1.default.resolve(uploadDir, 'avatars');
for (const dir of [uploadDir, exports.avatarsUploadDir]) {
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
}
const createDiskStorage = (targetDir) => multer_1.default.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        cb(null, `${uniqueSuffix}${ext}`);
    },
});
const receiptAllowedMimes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
];
const avatarAllowedMimes = [
    'image/jpeg',
    'image/png',
    'image/webp',
];
const createMimeFilter = (allowedMimes, errorMessage) => (_req, file, cb) => {
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    }
    else {
        cb(new Error(errorMessage));
    }
};
exports.uploadReceipt = (0, multer_1.default)({
    storage: createDiskStorage(uploadDir),
    limits: {
        fileSize: env_js_1.ENV.MAX_FILE_SIZE_MB * 1024 * 1024,
    },
    fileFilter: createMimeFilter(receiptAllowedMimes, 'الملف غير مدعوم! الصيغ المسموحة: JPG, PNG, WEBP, PDF فقط.'),
});
exports.uploadAvatar = (0, multer_1.default)({
    storage: createDiskStorage(exports.avatarsUploadDir),
    limits: {
        fileSize: env_js_1.ENV.MAX_FILE_SIZE_MB * 1024 * 1024,
    },
    fileFilter: createMimeFilter(avatarAllowedMimes, 'صيغة الصورة غير مدعومة! الصيغ المسموحة: JPG, PNG, WEBP فقط.'),
});
/**
 * حذف ملف الصورة الشخصية القديم بأمان من مجلد avatars فقط.
 */
async function removeAvatarFileSafely(avatarUrl) {
    if (!avatarUrl || typeof avatarUrl !== 'string')
        return;
    const match = avatarUrl.match(/\/uploads\/avatars\/([^/?#]+)$/);
    if (!match)
        return;
    const fileName = path_1.default.basename(match[1]);
    if (!fileName || fileName === '.' || fileName === '..')
        return;
    const resolvedPath = path_1.default.resolve(exports.avatarsUploadDir, fileName);
    if (!resolvedPath.startsWith(`${exports.avatarsUploadDir}${path_1.default.sep}`))
        return;
    try {
        await fs_1.default.promises.unlink(resolvedPath);
    }
    catch {
        // تجاهل الخطأ إذا لم يكن الملف موجوداً بالفعل على القرص
    }
}
