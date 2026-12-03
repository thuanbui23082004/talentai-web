/** Reads SSE data frames, including UTF-8 characters and frames split across network chunks. */
export async function* readEventStream(body: ReadableStream<Uint8Array>) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) return;
            buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, "\n");
            let separator: number;
            while ((separator = buffer.indexOf("\n\n")) !== -1) {
                const frame = buffer.slice(0, separator);
                buffer = buffer.slice(separator + 2);
                if (frame.length > 65_536) throw new Error("Event stream frame too large");
                const data = frame.split("\n")
                    .filter(line => line.startsWith("data:"))
                    .map(line => line.slice(5).replace(/^ /, ""));
                if (data.length) yield data.join("\n");
            }
            if (buffer.length > 65_536) throw new Error("Event stream frame too large");
        }
    } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}
