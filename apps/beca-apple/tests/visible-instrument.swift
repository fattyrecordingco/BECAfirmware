import Foundation
import Vision

// Read the actual simulator frame, including any dialogs covering the instrument.
let image = URL(fileURLWithPath: CommandLine.arguments[1])
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
request.recognitionLanguages = ["en-US"]
request.usesCPUOnly = true
try VNImageRequestHandler(url: image, options: [:]).perform([request])
let text = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string.lowercased() }
print(text.joined(separator: " "))
