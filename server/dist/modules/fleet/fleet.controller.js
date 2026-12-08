"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FleetController = void 0;
const fleet_service_js_1 = require("./fleet.service.js");
const response_util_js_1 = require("../../utils/response.util.js");
const socket_service_js_1 = require("../websocket/socket.service.js");
class FleetController {
    static async getTrucks(req, res) {
        try {
            const { status, truckType } = req.query;
            const trucks = await fleet_service_js_1.FleetService.getTrucks(req.user, { status, truckType });
            return (0, response_util_js_1.sendSuccess)(res, trucks, 'تم استرجاع قائمة الشاحنات بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الأسطول', 400);
        }
    }
    static async updateTelemetry(req, res) {
        try {
            const { truckId, latitude, longitude, speed, temperature } = req.body;
            const lat = parseFloat(latitude);
            const lng = parseFloat(longitude);
            const spd = parseFloat(speed || '0');
            const temp = temperature !== undefined && temperature !== '' ? parseFloat(temperature) : undefined;
            if (!truckId ||
                !Number.isFinite(lat) ||
                !Number.isFinite(lng) ||
                lat < -90 ||
                lat > 90 ||
                lng < -180 ||
                lng > 180) {
                return (0, response_util_js_1.sendError)(res, 'بيانات إحداثيات التتبع غير صالحة', 400);
            }
            const truck = await fleet_service_js_1.FleetService.updateTelemetry({
                truckId,
                latitude: lat,
                longitude: lng,
                speed: Number.isFinite(spd) && spd >= 0 ? spd : 0,
                temperature: temp !== undefined && Number.isFinite(temp) ? temp : undefined,
            }, req.user);
            // بث التحديث عبر الـ WebSockets لغرف الإدارة والمزود المعني فقط
            socket_service_js_1.SocketService.broadcastLocation({
                truckId: truck.id,
                fleetCode: truck.fleetCode,
                latitude: truck.lastLatitude,
                longitude: truck.lastLongitude,
                speed: truck.lastSpeed,
                temperature: truck.lastTemperature,
                providerId: truck.providerId,
            });
            return (0, response_util_js_1.sendSuccess)(res, truck, 'تم تحديث إحداثيات الشاحنة بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الأسطول', 400);
        }
    }
    static async getActiveAlerts(req, res) {
        try {
            const includeResolved = String(req.query.includeResolved || '').toLowerCase() === 'true';
            const alerts = await fleet_service_js_1.FleetService.getActiveAlerts(req.user, includeResolved);
            return (0, response_util_js_1.sendSuccess)(res, alerts, 'تم استرجاع تنبيهات الطوارئ');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الأسطول', 400);
        }
    }
    static async resolveAlert(req, res) {
        try {
            const { id } = req.params;
            const alert = await fleet_service_js_1.FleetService.resolveAlert(id);
            return (0, response_util_js_1.sendSuccess)(res, alert, 'تمت معالجة التنبيه بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الأسطول', 400);
        }
    }
    static async reopenAlert(req, res) {
        try {
            const { id } = req.params;
            const alert = await fleet_service_js_1.FleetService.reopenAlert(id);
            return (0, response_util_js_1.sendSuccess)(res, alert, 'تمت إعادة فتح التنبيه بنجاح');
        }
        catch (err) {
            return (0, response_util_js_1.handleControllerError)(res, err, 'تعذر معالجة طلب الأسطول', 400);
        }
    }
}
exports.FleetController = FleetController;
