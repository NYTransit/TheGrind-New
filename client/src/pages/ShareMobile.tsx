import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { 
  Download, 
  Copy, 
  ExternalLink,
  Instagram,
  Smartphone,
  Camera
} from 'lucide-react';

interface ShareAssetProps {
  platform: 'instagram' | 'tiktok' | 'snapchat';
  assetType: 'story' | 'feed' | 'video' | 'snap';
  referralUrl: string;
}

export default function ShareMobile() {
  const [location] = useLocation();
  const { toast } = useToast();
  const [platform, setPlatform] = useState<'instagram' | 'tiktok' | 'snapchat'>('instagram');
  const [assetType, setAssetType] = useState<'story' | 'feed' | 'video' | 'snap'>('story');
  const [referralUrl, setReferralUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    // Parse URL parameters
    const params = new URLSearchParams(location.split('?')[1] || '');
    const pathPlatform = location.split('/')[2] as 'instagram' | 'tiktok' | 'snapchat';
    const asset = params.get('asset') as 'story' | 'feed' | 'video' | 'snap';
    const refUrl = params.get('r') || '';

    setPlatform(pathPlatform || 'instagram');
    setAssetType(asset || 'story');
    setReferralUrl(decodeURIComponent(refUrl));

    // Generate share asset
    generateShareAsset(pathPlatform || 'instagram', asset || 'story', refUrl);
  }, [location]);

  const caption = `Join me on The Grind. Best SAT-style prep. We both get $10. Sign up here: ${referralUrl}`;

  const generateShareAsset = async (platform: string, type: string, refUrl: string) => {
    setIsGenerating(true);
    try {
      // Call API to generate share image
      const response = await fetch('/api/share/generate-asset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform,
          type,
          referralUrl: refUrl,
          size: type === 'story' ? '1080x1920' : '1080x1080'
        })
      });

      if (response.ok) {
        const blob = await response.blob();
        setImageUrl(URL.createObjectURL(blob));
      } else {
        // Fallback to generic image
        setImageUrl('/assets/share-generic.png');
      }
    } catch (error) {
      console.error('Failed to generate asset:', error);
      setImageUrl('/assets/share-generic.png');
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadImage = async () => {
    if (!imageUrl) return;

    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `the-grind-${platform}-${assetType}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Image downloaded!",
        description: "Ready to share on social media",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Please try again",
        variant: "destructive",
      });
    }
  };

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      toast({
        title: "Caption copied!",
        description: "Paste it when creating your post",
      });
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Please copy the caption manually",
        variant: "destructive",
      });
    }
  };

  const openApp = () => {
    const deepLinks = {
      instagram: 'instagram://app',
      tiktok: 'tiktok://open',
      snapchat: 'snapchat://'
    };

    window.location.href = deepLinks[platform];
    
    // Fallback to web version after a delay
    setTimeout(() => {
      const webUrls = {
        instagram: 'https://instagram.com',
        tiktok: 'https://tiktok.com',
        snapchat: 'https://snapchat.com'
      };
      window.open(webUrls[platform], '_blank');
    }, 2000);
  };

  const getPlatformConfig = () => {
    const configs = {
      instagram: {
        name: 'Instagram',
        icon: <Instagram className="h-5 w-5" />,
        instruction: assetType === 'story' 
          ? "Create a Story, pick the downloaded image, paste the caption, and add a Link Sticker for a tappable link."
          : "Create a post, pick the downloaded image, and paste the caption.",
        color: 'bg-pink-600 hover:bg-pink-700'
      },
      tiktok: {
        name: 'TikTok',
        icon: <Camera className="h-5 w-5" />,
        instruction: "Create a post, pick the downloaded media, paste the caption.",
        color: 'bg-black hover:bg-gray-800'
      },
      snapchat: {
        name: 'Snapchat',
        icon: <Camera className="h-5 w-5" />,
        instruction: "Create a Snap or Story, pick the downloaded image, paste the caption.",
        color: 'bg-yellow-500 hover:bg-yellow-600'
      }
    };
    return configs[platform];
  };

  const config = getPlatformConfig();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex items-center justify-center mb-2">
            {config.icon}
            <h1 className="ml-2 text-2xl font-bold text-gray-900 dark:text-white">
              Share on {config.name}
            </h1>
          </div>
          <p className="text-gray-600 dark:text-gray-400">
            Earn $10 when your friends join The Grind
          </p>
        </div>

        {/* Preview Image */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4 mb-6">
          <div className="aspect-square bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center overflow-hidden">
            {isGenerating ? (
              <div className="text-center">
                <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-2"></div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Generating image...</p>
              </div>
            ) : imageUrl ? (
              <img 
                src={imageUrl} 
                alt="Share preview" 
                className="w-full h-full object-cover rounded"
              />
            ) : (
              <div className="text-center">
                <Camera className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                <p className="text-sm text-gray-600 dark:text-gray-400">Preview not available</p>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 mb-6">
          <Button
            onClick={downloadImage}
            className="w-full h-12 text-lg font-semibold bg-blue-600 hover:bg-blue-700"
            disabled={isGenerating || !imageUrl}
            data-testid="download-image"
          >
            <Download className="h-5 w-5 mr-2" />
            Download Image
          </Button>

          <Button
            onClick={copyCaption}
            variant="outline"
            className="w-full h-12 text-lg font-semibold"
            data-testid="copy-caption"
          >
            <Copy className="h-5 w-5 mr-2" />
            Copy Caption
          </Button>

          <Button
            onClick={openApp}
            className={`w-full h-12 text-lg font-semibold text-white ${config.color}`}
            data-testid="open-app"
          >
            <ExternalLink className="h-5 w-5 mr-2" />
            Open {config.name}
          </Button>
        </div>

        {/* Instructions */}
        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 mb-6">
          <p className="text-sm text-blue-800 dark:text-blue-200">
            <strong>Next steps:</strong> {config.instruction}
          </p>
        </div>

        {/* Caption Preview */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Your Caption:</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-700 rounded p-2">
            {caption}
          </p>
        </div>

        {/* Footer */}
        <div className="text-center mt-6 text-xs text-gray-500">
          <p>Powered by The Grind • Share and earn rewards</p>
        </div>
      </div>
    </div>
  );
}