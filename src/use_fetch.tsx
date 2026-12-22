import { DependencyList, useEffect, useState } from 'react';

export interface FetchState<T> {
    data?: T,
    loading: boolean,
    error?: string,
}

// Runs `fetcher` whenever `deps` change and ignores responses that arrive after a
// newer request has started (e.g. clicking "next" several times quickly).
export function useFetch<T>(fetcher: () => Promise<T>, deps: DependencyList): FetchState<T> {
    const [state, setState] = useState<FetchState<T>>({ loading: true })

    useEffect(() => {
        let stale = false
        setState({ loading: true })
        fetcher()
            .then((data) => { if (!stale) setState({ data, loading: false }) })
            .catch((err: Error) => { if (!stale) setState({ loading: false, error: err.message ?? String(err) }) })
        return () => { stale = true }
        // fetcher is a fresh closure each render; callers list what it depends on in deps.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps)

    return state
}
