import type { Server as HttpServer } from "node:http"; // نوع السيرفر
import { Server } from "socket.io"; // مكتبة التحديث المباشر
import { readSession } from "./session.js"; // فحص الجلسة

type Topic = "products" | "sales"; // ما الذي تغير: المنتجات أو الفواتير

let io: Server | null = null; // قناة التحديث المباشر، فارغة قبل التشغيل

export const startLive = (server: HttpServer) => { // تشغيل التحديث المباشر مع السيرفر
  io = new Server(server, { cors: { origin: "*" } }); // تسمح للفرونت بالاتصال
  io.use(async (socket, next) => { // فحص كل متصل قبل قبوله
    try { // نحاول الفحص
      const session = await readSession(socket.handshake.auth.token); // التوكن القادم من المتصفح
      if (typeof session === "string") return next(new Error(session)); // نرفض من ليس له جلسة
      await socket.join(`user ${session._id}`); // نضعه في غرفة باسم حسابه
      next(); // نقبل الاتصال
    } catch { // إذا صار خطأ
      next(new Error("حدث خطأ في السيرفر")); // نرفض الاتصال
    } // نهاية المحاولة
  }); // نهاية الفحص
}; // نهاية الدالة

export const notify = (...topics: Topic[]) => { // إخبار كل الأجهزة أن شيئًا تغير، وكل جهاز يطلب بياناته حسب صلاحيته
  for (const topic of topics) io?.emit(topic); // إشارة فقط بدون بيانات، حتى لا يصل سعر الشراء للكاشير
}; // نهاية الدالة

export const notifyUser = (id: unknown) => { // إخبار أجهزة مستخدم واحد أن حسابه تغير
  io?.to(`user ${id}`).emit("account"); // تفحص أجهزته الجلسة فورًا
}; // نهاية الدالة
