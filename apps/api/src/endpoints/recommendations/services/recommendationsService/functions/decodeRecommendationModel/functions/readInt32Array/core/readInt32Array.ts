const readInt32Array = (buffer: Buffer) => {
  const size = Int32Array.BYTES_PER_ELEMENT
  return Int32Array.from({ length: buffer.length / size }, (_, index) =>
    buffer.readInt32LE(index * size),
  )
}

export { readInt32Array }
