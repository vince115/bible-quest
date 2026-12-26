// Finds the faces in pictures with macOS's Vision framework (offline). Run by measure.mjs.
// Prints one line per picture: its file name, then "left right top bottom" for each face (fractions of the picture).
import AppKit
import Vision

for path in CommandLine.arguments.dropFirst() {
  guard let image = NSImage(contentsOfFile: path)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { continue }
  let request = VNDetectFaceLandmarksRequest()
  try? VNImageRequestHandler(cgImage: image).perform([request])
  let faces = (request.results ?? []).map { face -> String in
    let b = face.boundingBox
    return String(format: "%.3f %.3f %.3f %.3f", b.minX, b.maxX, 1 - b.maxY, 1 - b.minY)
  }
  print(([(path as NSString).lastPathComponent] + faces).joined(separator: "|"))
}
