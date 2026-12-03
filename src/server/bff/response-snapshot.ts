export type ResponseSnapshot = {
    body: Uint8Array | null;
    status: number;
    statusText: string;
    headers: Headers;
};

// Consume the network stream once. Sharing Response.clone() chains can transfer
// the underlying buffers between stream branches on some Node/Undici versions.
export async function snapshotResponse(response: Response): Promise<ResponseSnapshot> {
    return {
        body: response.body === null ? null : new Uint8Array(await response.arrayBuffer()),
        status: response.status,
        statusText: response.statusText,
        headers: new Headers(response.headers),
    };
}

export function restoreResponse(snapshot: ResponseSnapshot) {
    return new Response(snapshot.body === null ? null : new Uint8Array(snapshot.body), {
        status: snapshot.status,
        statusText: snapshot.statusText,
        headers: new Headers(snapshot.headers),
    });
}
