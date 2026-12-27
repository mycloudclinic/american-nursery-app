/**
 * MX Merchant Payment Gateway Integration
 * 
 * Based on MX Merchant Checkout API v3
 * Documentation: https://developer.mxmerchant.com/reference/introduction
 */

interface MXMerchantConfig {
  consumerKey: string;
  consumerSecret: string;
  environment: 'sandbox' | 'production';
  merchantId: string;
}

interface PaymentRequest {
  amount: number;
  currency?: string;
  orderNumber: string;
  customerId?: string;
  billingAddress?: {
    firstName: string;
    lastName: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone?: string;
    email?: string;
  };
  shippingAddress?: {
    firstName: string;
    lastName: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone?: string;
  };
  cardData?: {
    cardNumber: string;
    cardExpiry: string; // MM/YY format
    cardCvv: string;
    cardHolderName: string;
  };
  vaultedCardId?: string;
  description?: string;
  customFields?: Record<string, string>;
}

interface PaymentResponse {
  success: boolean;
  transactionId?: string;
  authorizationCode?: string;
  avsResponse?: string;
  cvvResponse?: string;
  error?: {
    code: string;
    message: string;
  };
  rawResponse?: any;
}

interface VaultedCardRequest {
  cardNumber: string;
  cardExpiry: string; // MM/YY format
  cardCvv: string;
  cardHolderName: string;
  customerId: string;
  billingAddress: {
    firstName: string;
    lastName: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
    phone?: string;
    email?: string;
  };
}

interface VaultedCardResponse {
  success: boolean;
  vaultedCardId?: string;
  error?: {
    code: string;
    message: string;
  };
}

class MXMerchantClient {
  private config: MXMerchantConfig;
  private baseUrl: string;

  constructor(config: MXMerchantConfig) {
    this.config = config;
    this.baseUrl = config.environment === 'production' 
      ? 'https://api.mxmerchant.com/checkout/v3'
      : 'https://sandbox.api.mxmerchant.com/checkout/v3';
  }

  /**
   * Generate OAuth 1.0a signature for API requests
   */
  private generateOAuthSignature(method: string, url: string, params: Record<string, string>): string {
    // This is a simplified OAuth 1.0a implementation
    // In production, you should use a proper OAuth library like 'oauth-1.0a'
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const nonce = Math.random().toString(36).substring(2, 15);
    
    // For now, we'll use basic auth - you should implement proper OAuth 1.0a
    return Buffer.from(`${this.config.consumerKey}:${this.config.consumerSecret}`).toString('base64');
  }

  /**
   * Make authenticated request to MX Merchant API
   */
  private async makeRequest(endpoint: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', data?: any): Promise<any> {
    const url = `${this.baseUrl}${endpoint}`;
    const auth = this.generateOAuthSignature(method, url, data || {});

    const headers: Record<string, string> = {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    const options: RequestInit = {
      method,
      headers,
    };

    if (data && (method === 'POST' || method === 'PUT')) {
      options.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(url, options);
      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(`MX Merchant API Error: ${response.status} - ${responseData.message || 'Unknown error'}`);
      }

      return responseData;
    } catch (error) {
      console.error('MX Merchant API Request Failed:', error);
      throw error;
    }
  }

  /**
   * Process a payment
   */
  async processPayment(paymentRequest: PaymentRequest): Promise<PaymentResponse> {
    try {
      const paymentData = {
        amount: paymentRequest.amount,
        currency: paymentRequest.currency || 'USD',
        orderNumber: paymentRequest.orderNumber,
        customerId: paymentRequest.customerId,
        billingAddress: paymentRequest.billingAddress,
        shippingAddress: paymentRequest.shippingAddress,
        description: paymentRequest.description,
        customFields: paymentRequest.customFields,
        ...(paymentRequest.vaultedCardId 
          ? { vaultedCardId: paymentRequest.vaultedCardId }
          : { 
              cardData: {
                cardNumber: paymentRequest.cardData?.cardNumber,
                cardExpiry: paymentRequest.cardData?.cardExpiry,
                cardCvv: paymentRequest.cardData?.cardCvv,
                cardHolderName: paymentRequest.cardData?.cardHolderName,
              }
            }
        )
      };

      const response = await this.makeRequest('/payments', 'POST', paymentData);

      return {
        success: response.status === 'approved',
        transactionId: response.transactionId,
        authorizationCode: response.authorizationCode,
        avsResponse: response.avsResponse,
        cvvResponse: response.cvvResponse,
        rawResponse: response
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'PAYMENT_FAILED',
          message: error.message || 'Payment processing failed'
        }
      };
    }
  }

  /**
   * Void a payment (refund)
   */
  async voidPayment(transactionId: string): Promise<PaymentResponse> {
    try {
      const response = await this.makeRequest(`/payments/${transactionId}`, 'DELETE');

      return {
        success: response.status === 'voided',
        transactionId: response.transactionId,
        rawResponse: response
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'VOID_FAILED',
          message: error.message || 'Payment void failed'
        }
      };
    }
  }

  /**
   * Create a vaulted card (save card for future use)
   */
  async createVaultedCard(vaultRequest: VaultedCardRequest): Promise<VaultedCardResponse> {
    try {
      const response = await this.makeRequest('/vaulted-cards', 'POST', vaultRequest);

      return {
        success: true,
        vaultedCardId: response.vaultedCardId
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'VAULT_FAILED',
          message: error.message || 'Card vaulting failed'
        }
      };
    }
  }

  /**
   * Get customer's vaulted cards
   */
  async getVaultedCards(customerId: string): Promise<any[]> {
    try {
      const response = await this.makeRequest(`/customers/${customerId}/vaulted-cards`, 'GET');
      return response.vaultedCards || [];
    } catch (error: any) {
      console.error('Failed to fetch vaulted cards:', error);
      return [];
    }
  }

  /**
   * Delete a vaulted card
   */
  async deleteVaultedCard(vaultedCardId: string): Promise<boolean> {
    try {
      await this.makeRequest(`/vaulted-cards/${vaultedCardId}`, 'DELETE');
      return true;
    } catch (error: any) {
      console.error('Failed to delete vaulted card:', error);
      return false;
    }
  }
}

// Create singleton instance
let mxMerchantClient: MXMerchantClient | null = null;

export function getMXMerchantClient(): MXMerchantClient {
  if (!mxMerchantClient) {
    const config: MXMerchantConfig = {
      consumerKey: process.env.MX_MERCHANT_CONSUMER_KEY || '',
      consumerSecret: process.env.MX_MERCHANT_CONSUMER_SECRET || '',
      environment: (process.env.MX_MERCHANT_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
      merchantId: process.env.MX_MERCHANT_MERCHANT_ID || ''
    };

    if (!config.consumerKey || !config.consumerSecret) {
      throw new Error('MX Merchant credentials not configured');
    }

    mxMerchantClient = new MXMerchantClient(config);
  }

  return mxMerchantClient;
}

export type { PaymentRequest, PaymentResponse, VaultedCardRequest, VaultedCardResponse };
