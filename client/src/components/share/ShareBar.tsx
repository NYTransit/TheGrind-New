import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { 
  MessageSquare, 
  Copy, 
  Share2,
  ExternalLink,
  QrCode,
  Download,
  Instagram,
  Twitter,
  MessageCircle,
  Smartphone
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import QRCode from 'qrcode';

interface ShareBarProps {
  referralUrl: string;
  userName?: string;
  hasActiveSubscription?: boolean;
}

interface ShareButton {
  icon: React.ReactNode;
  label: string;
  action: () => void;
  className?: string;
}

export default function ShareBar({ referralUrl, userName = 'friend', hasActiveSubscription = false }: ShareBarProps) {
  const { toast } = useToast();
  const [isMobile, setIsMobile] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [showQRModal, setShowQRModal] = useState(false);
  const [showMobileModal, setShowMobileModal] = useState(false);

  // Generate share caption with URL encoding awareness
  const caption = `Join me on The Grind. Best SAT-style prep. We both get $10 in Visa gift cards when you sign up for an annual subscription. Sign up here: ${referralUrl}`;
  const shortCaption = `Join me on The Grind - we both get $10 in Visa gift cards!`;

  useEffect(() => {
    // Detect mobile
    const checkMobile = () => {
      const userAgent = navigator.userAgent.toLowerCase();
      return /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
    };
    setIsMobile(checkMobile());

    // Generate QR code
    QRCode.toDataURL(`/share/mobile?r=${encodeURIComponent(referralUrl)}`, {
      width: 200,
      margin: 2,
    }).then(setQrCodeUrl);
  }, [referralUrl]);

  // Utility functions
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Link copied!",
        description: "Share it with your friends to earn rewards",
      });
    } catch (err) {
      toast({
        title: "Copy failed",
        description: "Please copy the link manually",
        variant: "destructive",
      });
    }
  };

  const detectMacOS = () => {
    return navigator.userAgent.includes("Mac OS X");
  };

  const openWindow = (url: string) => {
    window.open(url, '_blank', 'width=600,height=400,scrollbars=yes,resizable=yes');
  };

  // Desktop share actions
  const shareViaMessages = () => {
    if (detectMacOS()) {
      window.location.href = `sms:&body=${encodeURIComponent(caption)}`;
    } else {
      setShowMobileModal(true);
    }
  };

  const shareViaTwitter = () => {
    openWindow(`https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}`);
  };

  const shareViaReddit = () => {
    openWindow(`https://www.reddit.com/submit?url=${encodeURIComponent(referralUrl)}&title=${encodeURIComponent("Join me on The Grind SAT prep - we both get $10 Visa gift cards!")}`);
  };

  const shareViaDiscord = async () => {
    await copyToClipboard(caption);
    openWindow('https://discord.com/app');
    toast({
      title: "Copied!",
      description: "Paste into Discord to share with friends",
    });
  };

  // Mobile share actions
  const shareViaInstagram = async () => {
    if (navigator.canShare && navigator.canShare({ files: [] })) {
      try {
        // Try to use native sharing if available
        await navigator.share({
          text: shortCaption,
          url: referralUrl,
        });
      } catch (err) {
        // Fallback to mobile landing page
        window.location.href = `/share/instagram?asset=story&r=${encodeURIComponent(referralUrl)}`;
      }
    } else {
      window.location.href = `/share/instagram?asset=story&r=${encodeURIComponent(referralUrl)}`;
    }
  };

  const shareViaTikTok = async () => {
    if (navigator.canShare && navigator.canShare({ files: [] })) {
      try {
        await navigator.share({
          text: shortCaption,
          url: referralUrl,
        });
      } catch (err) {
        window.location.href = `/share/tiktok?asset=video&r=${encodeURIComponent(referralUrl)}`;
      }
    } else {
      window.location.href = `/share/tiktok?asset=video&r=${encodeURIComponent(referralUrl)}`;
    }
  };

  const shareViaSnapchat = async () => {
    if (navigator.canShare && navigator.canShare({ files: [] })) {
      try {
        await navigator.share({
          text: shortCaption,
          url: referralUrl,
        });
      } catch (err) {
        window.location.href = `/share/snapchat?asset=snap&r=${encodeURIComponent(referralUrl)}`;
      }
    } else {
      window.location.href = `/share/snapchat?asset=snap&r=${encodeURIComponent(referralUrl)}`;
    }
  };

  const shareViaTextMobile = () => {
    try {
      window.location.href = `sms:?&body=${encodeURIComponent(caption)}`;
    } catch (err) {
      copyToClipboard(referralUrl);
    }
  };

  // Desktop buttons
  const desktopButtons: ShareButton[] = [
    {
      icon: <MessageSquare className="h-4 w-4" />,
      label: "Share & Earn",
      action: shareViaMessages,
      className: "bg-green-600 hover:bg-green-700 text-white",
    },
    {
      icon: <Twitter className="h-4 w-4" />,
      label: "X",
      action: shareViaTwitter,
      className: "bg-black hover:bg-gray-800 text-white",
    },
    {
      icon: <MessageCircle className="h-4 w-4" />,
      label: "Reddit",
      action: shareViaReddit,
      className: "bg-orange-600 hover:bg-orange-700 text-white",
    },
    {
      icon: <ExternalLink className="h-4 w-4" />,
      label: "Discord",
      action: shareViaDiscord,
      className: "bg-indigo-600 hover:bg-indigo-700 text-white",
    },
    {
      icon: <Copy className="h-4 w-4" />,
      label: "Copy Link",
      action: () => copyToClipboard(referralUrl),
      className: "bg-gray-600 hover:bg-gray-700 text-white",
    },
  ];

  // Mobile buttons
  const mobileButtons: ShareButton[] = [
    {
      icon: <Instagram className="h-4 w-4" />,
      label: "Instagram",
      action: shareViaInstagram,
      className: "bg-pink-600 hover:bg-pink-700 text-white",
    },
    {
      icon: <ExternalLink className="h-4 w-4" />,
      label: "TikTok",
      action: shareViaTikTok,
      className: "bg-black hover:bg-gray-800 text-white",
    },
    {
      icon: <ExternalLink className="h-4 w-4" />,
      label: "Snapchat",
      action: shareViaSnapchat,
      className: "bg-yellow-500 hover:bg-yellow-600 text-white",
    },
    {
      icon: <Smartphone className="h-4 w-4" />,
      label: "Text Message",
      action: shareViaTextMobile,
      className: "bg-blue-600 hover:bg-blue-700 text-white",
    },
    {
      icon: <Copy className="h-4 w-4" />,
      label: "Copy Link",
      action: () => copyToClipboard(referralUrl),
      className: "bg-gray-600 hover:bg-gray-700 text-white",
    },
  ];

  const buttons = isMobile ? mobileButtons : desktopButtons;

  // If user doesn't have active subscription, show subscription prompt
  if (!hasActiveSubscription) {
    return (
      <div className="fixed bottom-0 left-0 right-0 w-full bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 p-4 z-50 shadow-lg">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
            Want to earn $10 for every friend who signs up? Start referring today — first, you need an annual subscription.
          </p>
          <Button
            onClick={async () => {
              try {
                // First log the user out
                await fetch('/api/auth/signout', {
                  method: 'POST',
                  credentials: 'include'
                });
                
                // Then redirect to the sign-up page
                window.location.href = 'https://grindtestprep.com/auth/signup-subscription?plan=annual';
              } catch (error) {
                console.error('Error during logout and redirect:', error);
                // If logout fails, still try to redirect
                window.location.href = 'https://grindtestprep.com/auth/signup-subscription?plan=annual';
              }
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2"
            data-testid="signup-for-referrals"
          >
            Click here to sign up for annual plan
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 w-full bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 p-4 z-50 shadow-lg">
      <div className="max-w-6xl mx-auto">
        {/* Referral message */}
        <div className="text-center mb-3">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            For every friend you refer, you get $10 in Visa gift cards, and they get $10 in Visa gift cards after they sign up for an annual subscription.
          </p>
        </div>
        {/* Share buttons row */}
        <div className="flex justify-center gap-2 flex-wrap">
          {buttons.map((button, index) => (
            <Button
              key={index}
              onClick={button.action}
              className={`${button.className} min-w-[100px] h-10 text-sm font-medium`}
              data-testid={`share-${button.label.toLowerCase().replace(' ', '-')}`}
            >
              {button.icon}
              <span className="ml-2 hidden sm:inline">{button.label}</span>
              <span className="ml-2 sm:hidden">{button.label.split(' ')[0]}</span>
            </Button>
          ))}
        </div>

        {/* Caption text for reference */}
        <div className="mt-3 text-center text-xs text-gray-500 dark:text-gray-400 max-w-md mx-auto">
          {isMobile ? shortCaption : caption.substring(0, 100) + (caption.length > 100 ? '...' : '')}
        </div>
      </div>

      {/* Mobile fallback modal for non-macOS desktop */}
      <Dialog open={showMobileModal} onOpenChange={setShowMobileModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share via Text Message</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Open on your phone to send via text message.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={() => copyToClipboard(referralUrl)}
                className="flex-1"
                data-testid="modal-copy-link"
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy Link
              </Button>
              <Button
                onClick={() => setShowQRModal(true)}
                variant="outline"
                data-testid="modal-show-qr"
              >
                <QrCode className="h-4 w-4 mr-2" />
                Show QR
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* QR Code modal */}
      <Dialog open={showQRModal} onOpenChange={setShowQRModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Scan to Share on Mobile</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center space-y-4">
            {qrCodeUrl && (
              <img 
                src={qrCodeUrl} 
                alt="QR Code for mobile sharing" 
                className="w-48 h-48 border rounded-lg"
              />
            )}
            <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
              Scan with your phone to open mobile sharing options
            </p>
            <Button
              onClick={() => copyToClipboard(`${window.location.origin}/share/mobile?r=${encodeURIComponent(referralUrl)}`)}
              className="w-full"
              data-testid="qr-copy-mobile-link"
            >
              <Copy className="h-4 w-4 mr-2" />
              Copy Mobile Link
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}