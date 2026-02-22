-- SQL script to fix diagnostic questions with embedded passages
-- This addresses the systematic issue where passages are embedded in question text

-- Fix questions with <p><b>Passage:</b> pattern
UPDATE items 
SET 
  passage_html = CASE 
    WHEN stem_html LIKE '%<p><b>Passage:</b>%' THEN 
      -- Extract passage content between <p><b>Passage:</b> and </p><p><b>Question:</b>
      SUBSTRING(stem_html FROM '<p><b>Passage:</b>[[:space:]]*(.+?)</p><p><b>Question:</b>')
    ELSE passage_html
  END,
  stem_html = CASE 
    WHEN stem_html LIKE '%<p><b>Passage:</b>%' THEN 
      -- Extract question content after </p><p><b>Question:</b>
      SUBSTRING(stem_html FROM '</p><p><b>Question:</b>[[:space:]]*(.+)$')
    ELSE stem_html
  END
WHERE bank = 'diagnostic' 
  AND section = 'english'
  AND (passage_html IS NULL OR passage_html = '')
  AND stem_html LIKE '%<p><b>Passage:</b>%';

-- Fix questions with simpler Passage: pattern  
UPDATE items 
SET 
  passage_html = CASE 
    WHEN stem_html LIKE '%Passage:%' AND stem_html LIKE '%Question:%' THEN 
      -- Extract passage content between Passage: and Question:
      TRIM(SUBSTRING(stem_html FROM 'Passage:[[:space:]]*(.+?)Question:'))
    ELSE passage_html
  END,
  stem_html = CASE 
    WHEN stem_html LIKE '%Passage:%' AND stem_html LIKE '%Question:%' THEN 
      -- Extract question content after Question:
      TRIM(SUBSTRING(stem_html FROM 'Question:[[:space:]]*(.+)$'))
    ELSE stem_html
  END
WHERE bank = 'diagnostic' 
  AND section = 'english'
  AND (passage_html IS NULL OR passage_html = '')
  AND stem_html LIKE '%Passage:%'
  AND stem_html LIKE '%Question:%';