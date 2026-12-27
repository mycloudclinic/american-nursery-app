# 📸 Cloudinary Setup Guide

Your garden center now has **professional image management** built-in! Here's how to get it working:

## 🚀 Quick Setup (5 minutes)

### 1. **Create Free Cloudinary Account**
1. Go to [cloudinary.com](https://cloudinary.com)
2. Click "Sign Up for Free"
3. Choose the **Free Plan** (25 credits/month - perfect for starting!)

### 2. **Get Your Credentials**
After signing up, you'll see your **Dashboard** with:
- **Cloud Name**: `your-cloud-name`
- **API Key**: `123456789012345`
- **API Secret**: `abcdefghijklmnopqrstuvwxyz123456`

### 3. **Add to Environment Variables**
Copy your `.env.local` file and add these lines:

```bash
# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME="your-cloud-name"
CLOUDINARY_API_KEY="123456789012345"
CLOUDINARY_API_SECRET="abcdefghijklmnopqrstuvwxyz123456"
CLOUDINARY_UPLOAD_PRESET="garden-center-products"
```

### 4. **Create Upload Preset** (Optional but Recommended)
1. In Cloudinary Dashboard → Settings → Upload
2. Click "Add upload preset"
3. Name: `garden-center-products`
4. Signing Mode: `Signed`
5. Folder: `garden-center/products`
6. Save

## ✅ **What You Get:**

### **🎨 Professional Image Management**
- **Drag & drop uploads** directly in admin
- **Multiple images per product**
- **Primary image selection**
- **Automatic optimization** (WebP, compression, sizing)
- **Fast global CDN delivery**

### **📱 Mobile-Optimized Images**
- **Responsive sizing** (automatically serves right size for device)
- **Format conversion** (WebP for modern browsers, JPEG for older)
- **Quality optimization** (smaller files, same visual quality)

### **⚡ Performance Benefits**
- **Auto-resizing**: 64x64 for thumbnails, 400x400 for cards
- **Lazy loading compatible**
- **SEO-friendly** with proper alt text

## 🛠️ **How to Use:**

1. **Go to Admin** → Products
2. **Click "Images"** button next to any product
3. **Drag & drop** your plant photos
4. **Set primary image** (star icon)
5. **Done!** Images appear instantly in your store

## 💰 **Cost Breakdown:**
- **Free Tier**: 25 credits = 25GB storage + 25GB bandwidth + 25,000 transformations
- **Perfect for**: 500+ products with 2-3 images each
- **Upgrade when needed**: $89/month for 225 credits (scales with your business)

## 🔧 **Technical Features:**
- **Automatic backups** (Cloudinary stores originals)
- **Version control** (edit images non-destructively)
- **API-driven** (integrates perfectly with your Next.js app)
- **Global CDN** (fast loading worldwide)

## 🎯 **Next Steps:**
1. Set up Cloudinary account
2. Add environment variables
3. Restart your dev server: `npm run dev`
4. Start uploading product images!

Your garden center will have **professional-grade image management** that scales with your business! 🌱📸
