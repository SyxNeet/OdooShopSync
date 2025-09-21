import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { 
  EnhancedError, 
  ErrorType, 
  ErrorSeverity, 
  normalizeError, 
  createErrorDetails,
  ApiErrorResponse 
} from "../../../shared/errorTypes";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorDetails;
    
    try {
      // Try to parse JSON error response first
      const errorResponse: ApiErrorResponse = await res.json();
      if (errorResponse.error && errorResponse.error.details) {
        // Use enhanced error details from backend
        errorDetails = errorResponse.error.details;
      } else {
        // Fallback to basic error message
        errorDetails = normalizeError({
          message: errorResponse.error.message || res.statusText,
          status: res.status
        });
      }
    } catch {
      // If JSON parsing fails, fall back to text and normalize
      const text = await res.text() || res.statusText;
      errorDetails = normalizeError({
        message: `${res.status}: ${text}`,
        status: res.status
      });
    }
    
    throw new EnhancedError(errorDetails);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
