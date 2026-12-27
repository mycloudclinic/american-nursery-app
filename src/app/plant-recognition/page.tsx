'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Camera, 
  Upload, 
  Brain, 
  Sparkles, 
  Leaf, 
  Star, 
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import Link from 'next/link';

interface RecognitionResult {
  species: string;
  confidence: number;
  commonName: string;
  scientificName: string;
  careInstructions: string[];
  sunRequirement: string;
  waterRequirement: string;
  hardinessZone: string;
  matureSize: string;
  inStock: boolean;
  productId?: string;
  price?: number;
}

export default function PlantRecognitionPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<RecognitionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setSelectedImage(e.target?.result as string);
        setError(null);
        setResult(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCameraCapture = () => {
    // For demo purposes, we'll simulate camera capture
    // In a real implementation, you'd use getUserMedia API
    setError('Camera functionality requires HTTPS and user permission. Please use file upload for now.');
  };

  const analyzeImage = async () => {
    if (!selectedImage) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      // Simulate API call - replace with actual plant recognition API
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Mock result for demo
      const mockResult: RecognitionResult = {
        species: 'Acer palmatum',
        confidence: 94,
        commonName: 'Japanese Maple',
        scientificName: 'Acer palmatum',
        careInstructions: [
          'Plant in partial shade to full sun',
          'Water regularly, especially during dry periods',
          'Prune in late winter to early spring',
          'Fertilize in early spring with balanced fertilizer'
        ],
        sunRequirement: 'Partial Shade',
        waterRequirement: 'Moderate',
        hardinessZone: '5-8',
        matureSize: '15-25 feet',
        inStock: true,
        productId: '1',
        price: 89.99
      };

      setResult(mockResult);
    } catch (err) {
      setError('Failed to analyze image. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const resetAnalysis = () => {
    setSelectedImage(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-8">
          {/* Header */}
          <div className="mb-8">
            <Link 
              href="/" 
              className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to Home
            </Link>
            
            <div className="flex items-center space-x-3">
              <div className="bg-primary p-3 rounded-full">
                <Brain className="h-8 w-8 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">AI Plant Recognition</h1>
                <p className="text-gray-600">Identify any plant instantly with our advanced AI technology</p>
              </div>
            </div>
          </div>

          {/* How it Works */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>How It Works</CardTitle>
              <CardDescription>
                Our AI analyzes your plant photos to provide instant identification and care information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="bg-accent p-4 rounded-full w-fit mx-auto mb-4">
                    <Camera className="h-8 w-8 text-accent-foreground" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">1. Take a Photo</h3>
                  <p className="text-gray-600">Upload a clear image of the plant you want to identify</p>
                </div>
                
                <div className="text-center">
                  <div className="bg-accent p-4 rounded-full w-fit mx-auto mb-4">
                    <Sparkles className="h-8 w-8 text-accent-foreground" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">2. AI Analysis</h3>
                  <p className="text-gray-600">Our advanced AI identifies the species with high accuracy</p>
                </div>
                
                <div className="text-center">
                  <div className="bg-accent p-4 rounded-full w-fit mx-auto mb-4">
                    <Leaf className="h-8 w-8 text-accent-foreground" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">3. Get Results</h3>
                  <p className="text-gray-600">Receive detailed information and care instructions</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Image Upload Section */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Upload Plant Photo</CardTitle>
              <CardDescription>
                Take a photo or upload an image of the plant you want to identify
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!selectedImage ? (
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                    <div className="space-y-4">
                      <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                        <Camera className="h-8 w-8 text-gray-400" />
                      </div>
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">Upload a Plant Photo</h3>
                        <p className="text-gray-600">Take a clear photo or upload an existing image</p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Button onClick={() => fileInputRef.current?.click()}>
                          <Upload className="h-4 w-4 mr-2" />
                          Choose File
                        </Button>
                        <Button variant="outline" onClick={handleCameraCapture}>
                          <Camera className="h-4 w-4 mr-2" />
                          Take Photo
                        </Button>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative">
                    <img
                      src={selectedImage}
                      alt="Selected plant"
                      className="w-full max-w-md mx-auto rounded-lg shadow-lg"
                    />
                    <Button
                      variant="destructive"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={resetAnalysis}
                    >
                      Remove
                    </Button>
                  </div>
                  
                  <div className="flex justify-center">
                    <Button 
                      onClick={analyzeImage}
                      disabled={isAnalyzing}
                      size="lg"
                      className="px-8"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Brain className="h-4 w-4 mr-2" />
                          Identify Plant
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Error Display */}
          {error && (
            <Alert className="mb-8" variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Results Section */}
          {result && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span>Identification Results</span>
                </CardTitle>
                <CardDescription>
                  AI analysis completed with {result.confidence}% confidence
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Plant Information */}
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="font-semibold text-lg mb-3">Plant Information</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Common Name:</span>
                          <span className="font-medium">{result.commonName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Scientific Name:</span>
                          <span className="font-medium italic">{result.scientificName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Confidence:</span>
                          <Badge variant={result.confidence > 90 ? "default" : "secondary"}>
                            {result.confidence}%
                          </Badge>
                        </div>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-semibold text-lg mb-3">Growing Conditions</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Sun Requirement:</span>
                          <span className="font-medium">{result.sunRequirement}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Water Requirement:</span>
                          <span className="font-medium">{result.waterRequirement}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Hardiness Zone:</span>
                          <span className="font-medium">{result.hardinessZone}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Mature Size:</span>
                          <span className="font-medium">{result.matureSize}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Care Instructions */}
                  <div>
                    <h3 className="font-semibold text-lg mb-3">Care Instructions</h3>
                    <ul className="space-y-2">
                      {result.careInstructions.map((instruction, index) => (
                        <li key={index} className="flex items-start space-x-2">
                          <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <span className="text-gray-700">{instruction}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Availability */}
                  {result.inStock && result.productId && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-semibold text-green-900">Available in Our Store!</h4>
                          <p className="text-green-700">This plant is currently in stock</p>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-green-600">
                            ${result.price}
                          </div>
                          <Button 
                            onClick={() => router.push(`/products/${result.productId}`)}
                            className="mt-2"
                          >
                            View Product
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button onClick={resetAnalysis} variant="outline">
                      Analyze Another Plant
                    </Button>
                    {result.inStock && result.productId && (
                      <Button onClick={() => router.push(`/products/${result.productId}`)}>
                        Shop This Plant
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Demo Preview */}
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Try It Out</CardTitle>
              <CardDescription>
                Upload a photo of any plant to see how our AI recognition works
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-card rounded-xl shadow-lg overflow-hidden max-w-md mx-auto border">
                <div className="bg-primary p-4 text-primary-foreground text-center">
                  <h4 className="font-semibold">Plant Recognition Demo</h4>
                </div>
                <div className="p-6">
                  <div className="aspect-square bg-muted rounded-lg mb-4 flex items-center justify-center">
                    <div className="text-center">
                      <Camera className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">Your photo appears here</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Species:</span>
                      <span className="text-sm text-muted-foreground">Instant identification</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Confidence:</span>
                      <span className="text-sm text-primary">95% accurate</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">In Stock:</span>
                      <span className="text-sm text-primary">Ready to ship</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
