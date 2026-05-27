import UserService from "@repo/services/user";
import AuthService from "@repo/services/auth";
import SessionService from "@repo/services/session";
import FormService from "@repo/services/form";
import ResponseService from "@repo/services/response";
import AnalyticsService from "@repo/services/analytics";
import AdminService from "@repo/services/admin";
import EmailService from "@repo/services/email";
import AuditService from "@repo/services/audit";

export const userService = new UserService();
export const authService = new AuthService();
export const sessionService = new SessionService();
export const formService = new FormService();
export const responseService = new ResponseService();
export const analyticsService = new AnalyticsService();
export const adminService = new AdminService();
export const emailService = new EmailService();
export const auditService = new AuditService();
