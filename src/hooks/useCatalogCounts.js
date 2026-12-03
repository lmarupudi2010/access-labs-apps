import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { fetchCatalogCounts } from "@/lib/catalogCounts";

export default function useCatalogCounts({ staleTime = 0 } = {}) {
  const client = useQueryClient();
  const result = useQuery({ queryKey: ["catalogCounts"], queryFn: fetchCatalogCounts, staleTime });
  useEffect(() => {
    const refresh = () => client.invalidateQueries({ queryKey: ["catalogCounts"] });
    const unsubscribes = ["Book", "DigitalProduct", "Series"].map((name) => base44.entities[name].subscribe(refresh));
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [client]);
  return { counts: result.data || null, loading: result.isPending, error: result.error, retry: result.refetch };
}