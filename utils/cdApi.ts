import "server-only";
import { NarrationPath } from "../types/videosAndFilms";

// Re-export types from their canonical location
export type {
  ClientTag,
  ClientPerson,
  ClientFragment,
  FragmentsPagination,
  FragmentsResponse,
  ApiLanguage,
  TagCategory,
  TagCategoriesResponse,
} from "../types/api";

import type { FragmentsResponse, TagCategoriesResponse } from "../types/api";

// Shortest fetch revalidate sets the page's ISR interval, so keep in step with pages.
const PUBLIC_DATA_REVALIDATE = 60 * 60 * 24;

export const narrativesApi = {
  async getNarratives(): Promise<NarrationPath[]> {
    try {
      return await cdApiRequest<NarrationPath[]>({
        endpoint: "/client-narratives",
        options: {
          method: "GET",
          next: { revalidate: PUBLIC_DATA_REVALIDATE },
        },
      });
    } catch (error) {
      console.error("Error fetching narratives:", error);
      throw error;
    }
  },
};

export const fragmentsApi = {
  async getFragments(params: {
    languageCode: string;
    page?: number;
    limit?: number;
    disableCache?: boolean;
  }): Promise<FragmentsResponse> {
    try {
      // Build query parameters
      const queryParams = new URLSearchParams();
      queryParams.append("languageCode", params.languageCode);
      if (params.page) queryParams.append("page", params.page.toString());
      if (params.limit) queryParams.append("limit", params.limit.toString());

      const queryString = queryParams.toString();
      const endpoint = `/client-fragments${
        queryString ? `?${queryString}` : ""
      }`;

      // Set revalidation based on disableCache flag
      const options: RequestInit = {
        method: "GET",
        next: params.disableCache
          ? { revalidate: 0 } // Set revalidate to 0 to disable cache
          : { revalidate: PUBLIC_DATA_REVALIDATE },
      };

      return await cdApiRequest<FragmentsResponse>({
        endpoint,
        options,
      });
    } catch (error) {
      console.error("Error fetching fragments:", error);
      throw error;
    }
  },
};

export async function cdApiRequest<T>({
  endpoint,
  options,
  retries = 3,
}: {
  endpoint: string;
  options: RequestInit;
  retries?: number;
}): Promise<T> {
  const fetchWithRetry = async (attempt: number): Promise<Response> => {
    try {
      const response = await fetch(`${getApiConfig().baseUrl}${endpoint}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": getApiConfig().apiKey,
          ...options.headers,
        },
      });

      if (!response.ok) {
        throw new Error(
          `HTTP error: ${response.status} ${response.statusText} for ${options.method} ${endpoint}`,
        );
      }

      return response;
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      if (attempt <= retries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
        console.warn(
          `Retrying ${options.method} ${endpoint} (${attempt}/${retries}) in ${delay}ms due to error: ${errorMessage}`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        return fetchWithRetry(attempt + 1);
      } else {
        throw new Error(
          `Network error or max retries reached for ${options.method} ${endpoint}: ${errorMessage}`,
        );
      }
    }
  };

  const response = await fetchWithRetry(1);

  if (!response.ok) {
    throw new Error(`Failed to fetch: ${response.statusText}`);
  }

  if (response.status === 204) {
    return null as unknown as T;
  }

  return response.json();
}

import { serverEnv } from "./env";

type ApiConfig = {
  baseUrl: string;
  apiKey: string;
};

const getApiConfig = (): ApiConfig => {
  const env = serverEnv();
  return { baseUrl: env.BACKEND_API_URL, apiKey: env.BACKEND_API_KEY };
};

export const tagCategoriesApi = {
  async getTagCategories(languageCode: string): Promise<TagCategoriesResponse> {
    try {
      return await cdApiRequest<TagCategoriesResponse>({
        endpoint: `/client-tag-categories?languageCode=${languageCode}`,
        options: {
          method: "GET",
          next: { revalidate: PUBLIC_DATA_REVALIDATE },
        },
      });
    } catch (error) {
      console.error("Error fetching tag categories:", error);
      throw error;
    }
  },
};
