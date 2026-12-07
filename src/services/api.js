import axios from "axios";
import { authToken } from "@/utils/authToken";
import { bearerRejectionEndsSession } from "@/utils/sessionClock";

export const apiBaseUrl =
	globalThis.__CPL_API_BASE_URL__ || import.meta.env.VITE_API_BASE_URL;

const api = axios.create({
	baseURL: apiBaseUrl,
	// Long enough to survive a cold start on the free API host.
	timeout: 90000,
	headers: {
		"Content-Type": "application/json",
	},
});

api.interceptors.request.use(
	(config) => {
		const token = authToken.get();
		if (token) config.headers.Authorization = `Bearer ${token}`;
		return config;
	},
	(error) => Promise.reject(error),
);

api.interceptors.response.use(
	(response) => {
		// A call the server accepted is activity. The session clock starts again from here.
		if (authToken.get()) {
			window.dispatchEvent(new CustomEvent("cpl:session-touched"));
		}
		return response.data;
	},
	(error) => {
		console.error("API Error:", error.response?.data || error.message);
		// A wrong password, a public widget link, or the other device collecting a sign-in is not this session ending.
		const path = String(error.config?.url || "");
		if (error.response?.status === 401 && authToken.get() && bearerRejectionEndsSession(path)) {
			authToken.clear();
			// The server's message tells an idle timeout apart from a token that simply ran out.
			const message = error.response?.data?.message || error.response?.data?.detail;
			window.dispatchEvent(new CustomEvent("cpl:session-expired", { detail: { message } }));
		}
		if (error.response?.status === 403 && authToken.get()) {
			window.dispatchEvent(new CustomEvent("cpl:permission-denied"));
		}
		// Keep the HTTP status next to the server's message so screens can tell a limit from a bad code.
		const body = error.response?.data || error;
		if (body && typeof body === "object") body.httpStatus = error.response?.status;
		return Promise.reject(body);
	},
);

export default api;
