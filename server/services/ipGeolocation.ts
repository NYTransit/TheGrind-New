/**
 * IP Geolocation Service
 * Provides IP address tracking and location detection for user registrations
 */

import { Request } from 'express';

export interface IPLocationData {
  ip: string;
  country?: string;
  region?: string;
  city?: string;
}

/**
 * Extract client IP address from Express request
 * Handles various proxy scenarios and forwarded headers
 */
export function getClientIP(req: Request): string {
  // Check for forwarded IP from proxy/load balancer
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded && typeof forwarded === 'string') {
    // Take the first IP in the list (original client)
    return forwarded.split(',')[0].trim();
  }

  // Check for real IP header (some proxies use this)
  const realIP = req.headers['x-real-ip'];
  if (realIP && typeof realIP === 'string') {
    return realIP.trim();
  }

  // Check for Cloudflare connecting IP
  const cfConnectingIP = req.headers['cf-connecting-ip'];
  if (cfConnectingIP && typeof cfConnectingIP === 'string') {
    return cfConnectingIP.trim();
  }

  // Fallback to Express remote address
  return req.socket.remoteAddress || 'unknown';
}

/**
 * Get location information for an IP address
 * Uses a free IP geolocation service
 */
export async function getIPLocation(ip: string): Promise<IPLocationData> {
  // Don't try to geolocate localhost or private IPs
  if (ip === 'unknown' || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) {
    return {
      ip,
      country: 'Local/Private',
      region: 'Local/Private',
      city: 'Local/Private'
    };
  }

  try {
    // Using ipapi.co which provides free IP geolocation
    const response = await fetch(`https://ipapi.co/${ip}/json/`, {
      method: 'GET',
      headers: {
        'User-Agent': 'The Grind SAT Prep Platform'
      },
      // Add timeout to prevent hanging
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      ip,
      country: data.country_name || 'Unknown',
      region: data.region || 'Unknown',
      city: data.city || 'Unknown'
    };
    
  } catch (error) {
    console.warn('IP geolocation failed:', error);
    
    // Fallback: try a different service
    try {
      const fallbackResponse = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000)
      });

      if (fallbackResponse.ok) {
        const fallbackData = await fallbackResponse.json();
        
        if (fallbackData.status === 'success') {
          return {
            ip,
            country: fallbackData.country || 'Unknown',
            region: fallbackData.regionName || 'Unknown', 
            city: fallbackData.city || 'Unknown'
          };
        }
      }
    } catch (fallbackError) {
      console.warn('Fallback IP geolocation also failed:', fallbackError);
    }

    // Final fallback - return IP only
    return {
      ip,
      country: 'Unknown',
      region: 'Unknown',
      city: 'Unknown'
    };
  }
}

/**
 * Get comprehensive IP tracking data for user registration
 * Combines IP extraction and geolocation in one call
 */
export async function getRegistrationIPData(req: Request): Promise<IPLocationData> {
  const ip = getClientIP(req);
  const locationData = await getIPLocation(ip);
  

  
  return locationData;
}