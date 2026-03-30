import { io, type Socket } from "socket.io-client";
import { WS_URL } from "./config";

let socket: Socket | null = null;

export function getSocket(token: string) {
  if (!socket) {
    socket = io(WS_URL, {
      autoConnect: false,
      transports: ["websocket"],
      auth: { token },
    });
  }

  socket.auth = { token };

  if (!socket.connected) {
    socket.connect();
  }

  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
