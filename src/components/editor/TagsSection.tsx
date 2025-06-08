// src/components/editor/TagsSection.tsx

import React, { useEffect, useRef, useState, useCallback } from "react";
import Tagify from "@yaireo/tagify";
import "@yaireo/tagify/dist/tagify.css";
import { Tag } from "@/types/drafts";

// Define our custom tag data structure that extends Tagify's base TagData
interface CustomTagData extends Tagify.TagData {
  emoji?: string;
  color?: string;
  class?: string;
}

interface TagsInputProps {
  tags: Tag[];
  onChange?: (tags: Tag[]) => void;
  disabled?: boolean;
}

// Type for our suggestions - keep it simple
interface TagSuggestion {
  value: string;
  emoji: string;
}

// Debounce utility
function debounce<T extends (...args: any[]) => void>(fn: T, delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

const TagsInput: React.FC<TagsInputProps> = ({
  tags,
  onChange,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const tagifyRef = useRef<Tagify<CustomTagData> | null>(null);
  const isUpdatingTags = useRef(false);
  // Store last tags to compare
  const lastTagsRef = useRef<Tag[]>(tags);

  // Predefined suggestions with categories
  const tagSuggestions: TagSuggestion[] = [
    // Marketing related
    { value: "Marketing Strategy", emoji: "📈" },
    { value: "Content Marketing", emoji: "📝" },
    { value: "Social Media", emoji: "📱" },
    { value: "Email Marketing", emoji: "📧" },
    { value: "SEO", emoji: "🔍" },
    { value: "Analytics", emoji: "📊" },

    // Development related
    { value: "Web Development", emoji: "💻" },
    { value: "API Integration", emoji: "🔌" },
    { value: "Mobile App", emoji: "📱" },
    { value: "Database", emoji: "🗄️" },

    // Business related
    { value: "Startup", emoji: "🚀" },
    { value: "Business Strategy", emoji: "📊" },
    { value: "Product Launch", emoji: "🎯" },
    { value: "Customer Success", emoji: "🤝" },

    // Design related
    { value: "UI Design", emoji: "🎨" },
    { value: "UX Research", emoji: "🔍" },
    { value: "Branding", emoji: "✨" },
    { value: "Graphic Design", emoji: "🖼️" },
  ];

  // Generate a light, pleasant color
  const generatePastelColor = () => {
    const hue = Math.floor(Math.random() * 360);
    return `hsl(${hue}, 70%, 85%)`;
  };

  // Enhanced emoji mapping function
  const getTagEmoji = (tagName: string): string => {
    const emojiMap: Record<string, string> = {
      market: "📈",
      affiliate: "🤝",
      build: "🏗️",
      copy: "✍️",
      social: "📱",
      tech: "💻",
      design: "🎨",
      content: "📝",
      seo: "🔍",
      analytics: "📊",
      brand: "✨",
      startup: "🚀",
      email: "📧",
      web: "🌐",
      mobile: "📱",
      research: "🔬",
      strategy: "🎯",
      customer: "👥",
      product: "⚡",
      data: "📊",
      api: "🔌",
      dev: "👨‍💻",
    };

    const matchingKey = Object.keys(emojiMap).find((key) =>
      tagName.toLowerCase().includes(key.toLowerCase())
    );

    return matchingKey ? emojiMap[matchingKey] : "🏷️";
  };

  // Debounced onChange to batch rapid changes
  const debouncedOnChange = useCallback(
    debounce((newTags: Tag[]) => {
      onChange?.(newTags);
    }, 300),
    [onChange]
  );

  // Initialize Tagify only once
  useEffect(() => {
    if (!inputRef.current || tagifyRef.current) return;

    // Custom template for rendering tags
    const tagTemplate = function (tagData: CustomTagData) {
      return `
        <tag 
          title="${tagData.value}"
          contenteditable='false'
          spellcheck='false'
          class='tagify__tag ${tagData.class || ""}'
          style="--tag-bg: ${tagData.color}"
        >
          <x title='remove tag' class='tagify__tag__removeBtn'></x>
          <div>
            <span class='tagify__tag-text'>${tagData.emoji} ${tagData.value}</span>
          </div>
        </tag>
      `;
    };

    const dropdownItemTemplate = function (tagData: CustomTagData) {
      return `
        <div class='tagify__dropdown__item ${tagData.class || ""}'>
          <span>${tagData.emoji} ${tagData.value}</span>
        </div>
      `;
    };

    // Convert suggestions to match CustomTagData structure
    const whitelist: CustomTagData[] = tagSuggestions.map((suggestion) => ({
      value: suggestion.value,
      emoji: suggestion.emoji,
      color: generatePastelColor(),
    }));

    // Initialize Tagify with correct typing
    const tagifySettings: Partial<Tagify.TagifySettings<CustomTagData>> = {
      maxTags: 5,
      enforceWhitelist: false,
      skipInvalid: true,
      dropdown: {
        enabled: 1,
        maxItems: 10,
        classname: "tags-dropdown",
        closeOnSelect: true,
        searchKeys: ["value", "emoji"],
        position: "text",
        highlightFirst: true,
      },
      whitelist: whitelist,
      templates: {
        tag: tagTemplate,
        dropdownItem: dropdownItemTemplate,
      },
      transformTag: function (tagData: CustomTagData) {
        const suggestion = tagSuggestions.find(
          (s) => s.value.toLowerCase() === tagData.value.toLowerCase()
        );
        tagData.color = generatePastelColor();
        tagData.emoji = suggestion?.emoji || getTagEmoji(tagData.value);
      },
      callbacks: {
        add: function (e: CustomEvent) {
          if (isUpdatingTags.current) return;
          const tagify = e.detail.tagify as Tagify<CustomTagData>;
          const newTags = tagify.value;
          debouncedOnChange(
            newTags.map((tag) => ({
              id: tag.id || `tag-${Date.now()}-${Math.random()}`,
              name: tag.value,
              color: tag.color,
              emoji: tag.emoji,
            }))
          );
        },
        remove: function (e: CustomEvent) {
          if (isUpdatingTags.current) return;
          const tagify = e.detail.tagify as Tagify<CustomTagData>;
          const newTags = tagify.value;
          debouncedOnChange(
            newTags.map((tag) => ({
              id: tag.id || `tag-${Date.now()}-${Math.random()}`,
              name: tag.value,
              color: tag.color,
              emoji: tag.emoji,
            }))
          );
        },
      },
    };

    tagifyRef.current = new Tagify<CustomTagData>(
      inputRef.current,
      tagifySettings
    );

    // Set initial disabled state
    if (disabled && tagifyRef.current.DOM.scope) {
      tagifyRef.current.DOM.scope.setAttribute("readonly", "true");
      tagifyRef.current.DOM.scope.classList.add("tagify--disabled");
    }

    return () => {
      if (tagifyRef.current) {
        tagifyRef.current.destroy();
        tagifyRef.current = null;
      }
    };
  }, [debouncedOnChange]); // Add debouncedOnChange to deps

  // Only update Tagify if tags prop is different from current Tagify value
  useEffect(() => {
    if (!tagifyRef.current) return;
    // Deep compare tags
    const tagifyCurrent = tagifyRef.current.value || [];
    const tagsToCompare = (tags || []).map((t) => ({
      id: t.id,
      name: t.name,
      color: t.color,
      emoji: t.emoji,
    }));
    const tagifyToCompare = tagifyCurrent.map((t: any) => ({
      id: t.id,
      name: t.value,
      color: t.color,
      emoji: t.emoji,
    }));
    const isEqual =
      tagsToCompare.length === tagifyToCompare.length &&
      tagsToCompare.every(
        (t, i) =>
          t.id === tagifyToCompare[i].id &&
          t.name === tagifyToCompare[i].name &&
          t.color === tagifyToCompare[i].color &&
          t.emoji === tagifyToCompare[i].emoji
      );
    if (isEqual) return;
    isUpdatingTags.current = true;
    try {
      tagifyRef.current.removeAllTags();
      if (tags && tags.length > 0) {
        const initialTags: CustomTagData[] = tags.map((tag) => ({
          value: tag.name,
          id: tag.id,
          color: tag.color || generatePastelColor(),
          emoji: tag.emoji || getTagEmoji(tag.name),
        }));
        tagifyRef.current.addTags(initialTags);
      }
    } catch (error) {
      console.error("Error updating Tagify tags:", error);
    } finally {
      isUpdatingTags.current = false;
    }
  }, [tags]);

  // Update disabled state using DOM manipulation since setDisabled doesn't exist
  useEffect(() => {
    if (tagifyRef.current && tagifyRef.current.DOM.scope) {
      if (disabled) {
        tagifyRef.current.DOM.scope.setAttribute("readonly", "true");
        tagifyRef.current.DOM.scope.classList.add("tagify--disabled");
        // Disable input
        if (tagifyRef.current.DOM.input) {
          tagifyRef.current.DOM.input.setAttribute("disabled", "true");
        }
      } else {
        tagifyRef.current.DOM.scope.removeAttribute("readonly");
        tagifyRef.current.DOM.scope.classList.remove("tagify--disabled");
        // Enable input
        if (tagifyRef.current.DOM.input) {
          tagifyRef.current.DOM.input.removeAttribute("disabled");
        }
      }
    }
  }, [disabled]);

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        className="w-full bg-transparent border-none rounded-lg"
        placeholder={disabled ? "Read-only" : "Type to add tags..."}
      />
    </div>
  );
};

// export default TagsSection;
export { TagsInput };
