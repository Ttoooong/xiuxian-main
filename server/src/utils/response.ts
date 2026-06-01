import { Response } from 'express';

export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data?: T;
  timestamp: number;
}

export type ResponseHandler = (data?: any, message?: string) => void;

export function createResponseHandlers(res: Response): Record<string, ResponseHandler> {
  const send = (code: number, data?: any, message?: string) => {
    const response: ApiResponse = {
      code,
      message: message || (code === 0 ? 'success' : 'error'),
      data,
      timestamp: Date.now(),
    };
    res.status(code === 0 ? 200 : code).json(response);
  };

  return {
    success: (data?: any, message?: string) => send(0, data, message),
    created: (data?: any, message?: string) => send(201, data, message),
    badRequest: (data?: any, message?: string) => send(400, data, message),
    unauthorized: (data?: any, message?: string) => send(401, data, message),
    forbidden: (data?: any, message?: string) => send(403, data, message),
    notFound: (data?: any, message?: string) => send(404, data, message),
    serverError: (data?: any, message?: string) => send(500, data, message),
  };
}

export function successResponse<T>(res: Response, data?: T, message: string = 'success'): void {
  res.json({
    code: 0,
    message,
    data,
    timestamp: Date.now(),
  });
}

export function errorResponse(res: Response, code: number, message: string, data?: any): void {
  res.status(code).json({
    code,
    message,
    data,
    timestamp: Date.now(),
  });
}