'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Building2, 
  Users, 
  MapPin, 
  Phone, 
  Mail, 
  FileText, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  ArrowLeft
} from 'lucide-react';
import Link from 'next/link';

interface WholesaleApplication {
  status: string;
  appliedAt: string | null;
  approvedAt: string | null;
  notes: string | null;
  businessName: string | null;
  businessType: string | null;
  expectedMonthlyVolume: number | null;
  businessYearsOperation: number | null;
  accountManager: {
    id: string;
    name: string;
    email: string;
  } | null;
}

const businessTypes = [
  { value: 'RETAILER', label: 'Retail Garden Center' },
  { value: 'LANDSCAPER', label: 'Landscaping Company' },
  { value: 'CONTRACTOR', label: 'Contractor' },
  { value: 'NURSERY', label: 'Nursery' },
  { value: 'FARM', label: 'Farm' },
  { value: 'OTHER', label: 'Other' },
];

export default function WholesaleApplicationPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [application, setApplication] = useState<WholesaleApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    businessName: '',
    businessType: '',
    taxId: '',
    businessLicense: '',
    businessYearsOperation: '',
    expectedMonthlyVolume: '',
    businessDescription: '',
    contactPerson: '',
    phone: '',
    businessAddress: {
      street1: '',
      street2: '',
      city: '',
      state: '',
      zipCode: '',
    },
  });

  // Redirect if not authenticated
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin?callbackUrl=/wholesale/apply');
    }
  }, [status, router]);

  // Load existing application
  useEffect(() => {
    if (session?.user) {
      loadApplication();
    }
  }, [session]);

  const loadApplication = async () => {
    try {
      const response = await fetch('/api/auth/wholesale-application');
      const data = await response.json();
      
      if (data.success) {
        setApplication(data.application);
        
        // Pre-fill form with existing data
        if (data.application.businessName) {
          setFormData(prev => ({
            ...prev,
            businessName: data.application.businessName || '',
            businessType: data.application.businessType || '',
            businessYearsOperation: data.application.businessYearsOperation?.toString() || '',
            expectedMonthlyVolume: data.application.expectedMonthlyVolume?.toString() || '',
          }));
        }
      }
    } catch (error) {
      console.error('Failed to load application:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/auth/wholesale-application', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          businessYearsOperation: parseInt(formData.businessYearsOperation),
          expectedMonthlyVolume: parseInt(formData.expectedMonthlyVolume),
        }),
      });

      const data = await response.json();

      if (data.success) {
        setSuccess(true);
        setApplication({
          status: 'APPLICATION_PENDING',
          appliedAt: new Date().toISOString(),
          approvedAt: null,
          notes: null,
          businessName: formData.businessName,
          businessType: formData.businessType,
          expectedMonthlyVolume: parseInt(formData.expectedMonthlyVolume),
          businessYearsOperation: parseInt(formData.businessYearsOperation),
          accountManager: null,
        });
      } else {
        setError(data.message || 'Failed to submit application');
      }
    } catch (error) {
      setError('Failed to submit application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...(prev[parent as keyof typeof prev] as Record<string, string>),
          [child]: value,
        },
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value,
      }));
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return null; // Will redirect
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'APPLICATION_PENDING':
        return <Clock className="h-5 w-5 text-yellow-600" />;
      case 'REJECTED':
        return <AlertCircle className="h-5 w-5 text-red-600" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-600" />;
    }
  };

  const getStatusMessage = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return 'Your wholesale application has been approved! You now have access to wholesale pricing.';
      case 'APPLICATION_PENDING':
        return 'Your wholesale application is currently under review. We will contact you within 2-3 business days.';
      case 'REJECTED':
        return 'Your wholesale application was not approved. Please contact us for more information.';
      default:
        return 'You have not yet applied for wholesale pricing.';
    }
  };

  return (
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
            <Building2 className="h-8 w-8 text-green-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Wholesale Application</h1>
              <p className="text-gray-600">Apply for wholesale pricing and bulk discounts</p>
            </div>
          </div>
        </div>

        {/* Application Status */}
        {application && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                {getStatusIcon(application.status)}
                <span>Application Status</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Alert>
                <AlertDescription>
                  {getStatusMessage(application.status)}
                </AlertDescription>
              </Alert>
              
              {application.appliedAt && (
                <div className="mt-4 text-sm text-gray-600">
                  <p>Applied: {new Date(application.appliedAt).toLocaleDateString()}</p>
                  {application.approvedAt && (
                    <p>Approved: {new Date(application.approvedAt).toLocaleDateString()}</p>
                  )}
                  {application.accountManager && (
                    <div className="mt-2">
                      <p className="font-medium">Your Account Manager:</p>
                      <p>{application.accountManager.name} - {application.accountManager.email}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Eligibility Requirements */}
        {(!application || application.status === 'NOT_APPLIED') && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center">
                <FileText className="h-5 w-5 mr-2" />
                Policies, Terms & Conditions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm max-w-none">
                <p className="text-gray-700 mb-4">
                  Read below to see if you are eligible for applying & receiving wholesale pricing. 
                  We sell to the public at a fair market price. In order to qualify for wholesale prices 
                  you must fall under one or more of the following categories:
                </p>
                
                <ol className="list-decimal list-inside space-y-2 text-gray-700 mb-4">
                  <li>Be established on our customer list as a wholesale business.</li>
                  <li>Be registered with the state as a nursery or a nursery stock dealer.</li>
                  <li>Have a checking account that indicates your company is a nursery, landscape contractor, 
                      landscape maintenance contractor, landscape architect or municipality.</li>
                </ol>
                
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-blue-900 font-medium mb-2">Important Notice:</p>
                  <p className="text-blue-800 text-sm">
                    In order to qualify for wholesale prices, a company must be using the plants they purchase 
                    for business purposes. We reserve the right to withdraw wholesale status from anyone 
                    purchasing plants for personal use.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Application Form */}
        {(!application || application.status === 'NOT_APPLIED') && (
          <Card>
            <CardHeader>
              <CardTitle>Business Information</CardTitle>
              <CardDescription>
                Please provide accurate business information for wholesale pricing consideration.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert className="mb-6" variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="mb-6">
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    Your wholesale application has been submitted successfully! We will review your application and contact you within 2-3 business days.
                  </AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Business Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold flex items-center">
                    <Building2 className="h-5 w-5 mr-2" />
                    Business Details
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="businessName">Business Name *</Label>
                      <Input
                        id="businessName"
                        value={formData.businessName}
                        onChange={(e) => handleInputChange('businessName', e.target.value)}
                        required
                        placeholder="Your business name"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="businessType">Business Type *</Label>
                      <Select value={formData.businessType} onValueChange={(value) => handleInputChange('businessType', value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select business type" />
                        </SelectTrigger>
                        <SelectContent>
                          {businessTypes.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="businessYearsOperation">Years in Operation *</Label>
                      <Input
                        id="businessYearsOperation"
                        type="number"
                        min="0"
                        value={formData.businessYearsOperation}
                        onChange={(e) => handleInputChange('businessYearsOperation', e.target.value)}
                        required
                        placeholder="0"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="expectedMonthlyVolume">Expected Monthly Volume *</Label>
                      <Input
                        id="expectedMonthlyVolume"
                        type="number"
                        min="0"
                        value={formData.expectedMonthlyVolume}
                        onChange={(e) => handleInputChange('expectedMonthlyVolume', e.target.value)}
                        required
                        placeholder="Estimated monthly purchase amount"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="taxId">Tax ID (Optional)</Label>
                      <Input
                        id="taxId"
                        value={formData.taxId}
                        onChange={(e) => handleInputChange('taxId', e.target.value)}
                        placeholder="EIN or Tax ID"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="businessLicense">Business License (Optional)</Label>
                      <Input
                        id="businessLicense"
                        value={formData.businessLicense}
                        onChange={(e) => handleInputChange('businessLicense', e.target.value)}
                        placeholder="License number"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="businessDescription">Business Description (Optional)</Label>
                    <Textarea
                      id="businessDescription"
                      value={formData.businessDescription}
                      onChange={(e) => handleInputChange('businessDescription', e.target.value)}
                      placeholder="Tell us about your business..."
                      rows={3}
                    />
                  </div>
                </div>

                <Separator />

                {/* Contact Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold flex items-center">
                    <Users className="h-5 w-5 mr-2" />
                    Contact Information
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="contactPerson">Contact Person *</Label>
                      <Input
                        id="contactPerson"
                        value={formData.contactPerson}
                        onChange={(e) => handleInputChange('contactPerson', e.target.value)}
                        required
                        placeholder="Full name"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="phone">Phone Number *</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                        required
                        placeholder="(555) 123-4567"
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Business Address */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold flex items-center">
                    <MapPin className="h-5 w-5 mr-2" />
                    Business Address
                  </h3>
                  
                  <div>
                    <Label htmlFor="street1">Street Address *</Label>
                    <Input
                      id="street1"
                      value={formData.businessAddress.street1}
                      onChange={(e) => handleInputChange('businessAddress.street1', e.target.value)}
                      required
                      placeholder="123 Main Street"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="street2">Street Address 2 (Optional)</Label>
                    <Input
                      id="street2"
                      value={formData.businessAddress.street2}
                      onChange={(e) => handleInputChange('businessAddress.street2', e.target.value)}
                      placeholder="Suite 100"
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="city">City *</Label>
                      <Input
                        id="city"
                        value={formData.businessAddress.city}
                        onChange={(e) => handleInputChange('businessAddress.city', e.target.value)}
                        required
                        placeholder="City"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="state">State *</Label>
                      <Input
                        id="state"
                        value={formData.businessAddress.state}
                        onChange={(e) => handleInputChange('businessAddress.state', e.target.value)}
                        required
                        placeholder="State"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="zipCode">ZIP Code *</Label>
                      <Input
                        id="zipCode"
                        value={formData.businessAddress.zipCode}
                        onChange={(e) => handleInputChange('businessAddress.zipCode', e.target.value)}
                        required
                        placeholder="12345"
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Submit Button */}
                <div className="flex justify-end space-x-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => router.back()}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {submitting ? 'Submitting...' : 'Submit Application'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
