(function () {
  function initializePortfolioChat() {
    const chatPanel = document.getElementById('chatPanel');
    const chatWidget = document.querySelector('[data-chatbot]');
    const chatForm = document.getElementById('portfolioChatForm');
    const chatInput = document.getElementById('portfolioChatInput');
    const chatMessages = document.getElementById('chatMessages');
    const chatSendButton = chatForm ? chatForm.querySelector('.portfolio-chat-send') : null;
    const chatCloseButton = document.querySelector('.portfolio-chat-close');
    const chatPromptButtons = Array.from(document.querySelectorAll('[data-chat-prompt]'));

    if (!chatPanel || !chatWidget || !chatForm || !chatInput || !chatMessages || !chatSendButton) return;

    let responsePending = false;
    const stopWords = new Set([
      'a', 'about', 'am', 'an', 'and', 'are', 'can', 'do', 'does', 'for', 'have',
      'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or', 'please', 'tell',
      'that', 'the', 'there', 'this', 'to', 'what', 'when', 'where', 'which', 'who',
      'with', 'you', 'your', 'achievement', 'achievements', 'certificate',
      'certificates', 'certification', 'certifications', 'faq', 'faqs', 'question',
      'questions', 'show', 'list', 'listed'
    ]);

    function cleanText(value) {
      return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function normalize(value) {
      return cleanText(value).toLowerCase().replace(/[^a-z0-9+#.\s]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function queryTerms(value) {
      return normalize(value).split(/\s+/).map(function (term) {
        return term.replace(/^\.+|\.+$/g, '');
      }).filter(Boolean);
    }

    function safeHref(value) {
      if (!value) return '';
      try {
        const url = new URL(value, document.baseURI);
        if (url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:') {
          return url.href;
        }
      } catch (error) {
        return '';
      }
      return '';
    }

    function sectionText(id) {
      const section = document.getElementById(id);
      return section ? cleanText(section.innerText || section.textContent) : '';
    }

    function collectProjects() {
      const section = document.getElementById('projects');
      if (!section) return [];

      return Array.from(section.querySelectorAll('.project-card, .archive-card')).map(function (card) {
        const title = card.querySelector('h3, h4');
        const description = card.querySelector('.project-content > p, p');
        const tags = Array.from(card.querySelectorAll('.project-tags span'))
          .map(function (tag) { return cleanText(tag.textContent); })
          .filter(Boolean);
        const links = Array.from(card.querySelectorAll('.project-links a[href], a[href]'))
          .map(function (anchor) {
            const href = safeHref(anchor.getAttribute('href'));
            return href ? {
              label: cleanText(anchor.textContent).replace(/[↗\s]+$/g, '') || 'Visit project',
              href: href
            } : null;
          })
          .filter(Boolean);

        return {
          title: title ? cleanText(title.textContent) : '',
          description: description ? cleanText(description.textContent) : '',
          tags: tags,
          links: links
        };
      }).filter(function (project) { return project.title; });
    }

    function collectContactLinks() {
      const anchors = Array.from(document.querySelectorAll('a[href]'));
      function findHref(pattern) {
        const anchor = anchors.find(function (item) { return pattern.test(item.getAttribute('href') || ''); });
        return anchor ? safeHref(anchor.getAttribute('href')) : '';
      }

      const whatsappButton = document.getElementById('sendWhatsapp');
      const whatsappHref = whatsappButton
        ? safeHref(whatsappButton.getAttribute('data-whatsapp-url'))
        : '';

      return [
        { label: 'Email', href: findHref(/^mailto:/i) },
        { label: 'WhatsApp', href: whatsappHref || findHref(/^https:\/\/wa\.me\//i) },
        { label: 'LinkedIn', href: findHref(/linkedin\.com/i) },
        { label: 'GitHub', href: findHref(/github\.com/i) },
        { label: 'Instagram', href: findHref(/instagram\.com/i) }
      ].filter(function (link) { return link.href; });
    }

    function collectSkills() {
      const technologies = Array.from(document.querySelectorAll('#skills .tech-card'))
        .map(function (item) { return cleanText(item.textContent); })
        .filter(Boolean);
      const frameworkNote = document.querySelector('#skills .skills-note');
      const focusAreas = Array.from(document.querySelectorAll('#skills .area-card h4'))
        .map(function (item) { return cleanText(item.textContent); })
        .filter(Boolean);
      const toolCards = Array.from(document.querySelectorAll('#tools .tool-card'));
      const tools = toolCards.map(function (card) {
        const name = card.querySelector('h3');
        const level = card.querySelector('.tool-level');
        if (!name) return '';
        return cleanText(name.textContent) + (level ? ' (' + cleanText(level.textContent) + ')' : '');
      }).filter(Boolean);
      const toolsNote = document.querySelector('#tools .tools-note');
      const parts = [];

      if (technologies.length) parts.push('Core technologies listed on my portfolio: ' + technologies.join(', ') + '.');
      if (frameworkNote) parts.push(cleanText(frameworkNote.textContent));
      if (focusAreas.length) parts.push('Development areas: ' + focusAreas.join(', ') + '.');
      if (tools.length) parts.push('Tools: ' + tools.join(', ') + '.');
      if (toolsNote) parts.push(cleanText(toolsNote.textContent));

      return parts.length ? parts.join('\n\n') : sectionText('skills') + '\n\n' + sectionText('tools');
    }

    function answerSkills() {
      const skills = collectSkills();
      return skills
        ? 'Here are the skills, technologies, and tools listed on my portfolio:\n\n' + skills
        : 'I do not have skill or tool details listed on this page yet.';
    }

    function rankedItems(items, question) {
      const terms = queryTerms(question).filter(function (term) {
        return term.length > 2 && !stopWords.has(term);
      });
      if (!terms.length) return items;

      return items.map(function (item) {
        const haystack = normalize(item.searchText);
        return {
          item: item,
          score: terms.reduce(function (score, term) {
            return score + (haystack.indexOf(term) !== -1 ? 1 : 0);
          }, 0)
        };
      }).filter(function (match) { return match.score > 0; })
        .sort(function (a, b) { return b.score - a.score; })
        .map(function (match) { return match.item; });
    }

    function collectAchievements() {
      return Array.from(document.querySelectorAll('#certifications .achievement-card, #achievements .achievement-card'))
        .map(function (card) {
          return {
            title: cleanText(card.querySelector('h3') ? card.querySelector('h3').textContent : card.textContent),
            type: cleanText(card.querySelector('.achievement-type') ? card.querySelector('.achievement-type').textContent : ''),
            searchText: cleanText(card.textContent)
          };
        }).filter(function (item) { return item.title; });
    }

    function collectFaqs() {
      return Array.from(document.querySelectorAll('#faqs .faq-item')).map(function (item) {
        const question = item.querySelector('.faq-question span:first-child') || item.querySelector('.faq-question');
        const answer = item.querySelector('.faq-answer');
        return {
          question: question ? cleanText(question.textContent) : '',
          answer: answer ? cleanText(answer.textContent) : '',
          searchText: cleanText(item.textContent)
        };
      }).filter(function (item) { return item.question && item.answer; });
    }

    function answerProjects() {
      const projects = collectProjects();
      if (!projects.length) return sectionText('projects') || 'I do not have project details listed on this page yet.';

      const lines = projects.map(function (project) {
        const details = ['**' + project.title + '**'];
        if (project.description) details[0] += ' — ' + project.description;
        if (project.tags.length) details.push('Tech: ' + project.tags.join(', '));
        if (project.links.length) {
          details.push('Links: ' + project.links.map(function (link) {
            return '[' + link.label + '](' + link.href + ')';
          }).join(' · '));
        }
        return details.join('\n');
      });

      return 'Here are the projects listed on my portfolio:\n\n' + lines.join('\n\n');
    }

    function answerAchievements(question) {
      const faqIntent = /\bfaqs?\b|\bquestions?\b/.test(normalize(question));
      const faqs = collectFaqs();
      if (faqIntent) {
        const matchedFaqs = rankedItems(faqs, question);
        if (matchedFaqs.length) {
          return matchedFaqs.slice(0, 3).map(function (item) {
            return '**' + item.question + '**\n' + item.answer;
          }).join('\n\n');
        }
        return 'I could not find a matching FAQ on my portfolio. Try asking about a project, skill, study, experience, or contact detail.';
      }

      const achievements = collectAchievements();
      const achievementTerms = queryTerms(question).filter(function (term) {
        return term.length > 2 && !stopWords.has(term);
      });
      const matchedAchievements = rankedItems(achievements, question);

      if (matchedAchievements.length) {
        return 'Here are the matching learning milestones listed on my portfolio:\n\n' +
          matchedAchievements.map(function (item) {
            return '• ' + (item.type ? item.type + ': ' : '') + item.title;
          }).join('\n');
      }
      if (!achievementTerms.length && achievements.length) {
        return 'My listed learning milestones are:\n\n' + achievements.map(function (item) {
          return '• ' + (item.type ? item.type + ': ' : '') + item.title;
        }).join('\n');
      }

      const matchedFaqs = rankedItems(faqs, question);
      if (matchedFaqs.length) {
        return matchedFaqs.slice(0, 3).map(function (item) {
          return '**' + item.question + '**\n' + item.answer;
        }).join('\n\n');
      }
      if (!achievementTerms.length && faqs.length) {
        return 'Here are answers to common questions from my portfolio:\n\n' + faqs.map(function (item) {
          return '**' + item.question + '**\n' + item.answer;
        }).join('\n\n');
      }
      return 'I could not find a matching milestone or FAQ on my portfolio. Try asking about a project, skill, study, experience, or contact detail.';
    }

    function answerContact() {
      const links = collectContactLinks();
      if (!links.length) return 'My contact details are listed in the Contact section of this portfolio.';
      return 'You can reach me through these portfolio links:\n\n' + links.map(function (link) {
        return '[' + link.label + '](' + link.href + ')';
      }).join(' · ');
    }

    function answerQuestion(question) {
      const query = normalize(question);
      const contactIntent = /\b(contact|email|whatsapp|linkedin|github|instagram|reach|phone)\b/.test(query);
      const internshipIntent = /\binternships?\b/.test(query);
      const experienceContext = /\b(experience|history|jamwah|responsibilit|what is|what are|tell me about)\b/.test(query);
      const availabilityIntent = /\b(open to|available|availability|hire|hiring|freelance|collaborat\w*|job opportunities|work with)\b/.test(query);

      if (/^(hi|hello|hey|salam|who are you|who is this)$/.test(query)) {
        return 'Hi! I’m the AI version of Ibrahim. Ask me about my projects, skills, studies, experience, or internship availability.';
      }
      if (contactIntent) return answerContact();
      if (availabilityIntent || (internshipIntent && !experienceContext)) {
        return 'Yes—I’m actively open to software engineering internships, collaborative builds, and freelance web projects.\n\n' + answerContact();
      }
      if (/\bprojects?\b|\bbuilds?\b|\bcreated\b|\bdeveloped\b/.test(query)) return answerProjects();
      if (/\bachievements?\b|\bcertificates?\b|\bcertifications?\b|\bfaqs?\b|\bmilestones?\b/.test(query)) {
        return answerAchievements(question);
      }
      if (/\bskills?\b|\btechnolog(?:y|ies)\b|\blanguages?\b|\bframeworks?\b|\btools?\b|\bstack\b|\bbackend\b|\bfrontend\b|\bprogramming\b/.test(query)) {
        return answerSkills();
      }
      if (/\beducation\b|\bstudy\b|\bstudies\b|\buniversity\b|\bcollege\b|\bdegree\b|\bcomsats\b/.test(query)) {
        return 'Here is my education information from the portfolio:\n\n' + sectionText('education');
      }
      if (/\bexperience\b|\binternship\b|\bjamwah\b|\bwork history\b|\bcareer\b/.test(query)) {
        return 'Here is my listed experience:\n\n' + sectionText('experience');
      }
      return 'I can only answer questions about my portfolio and the information on this page. Ask me about my projects, skills, studies, experience, availability, or contact details.\n\n' + answerContact();
    }

    function appendTextWithBreaks(parent, text) {
      const lines = String(text).split('\n');
      lines.forEach(function (line, index) {
        if (index) parent.appendChild(document.createElement('br'));
        if (line) parent.appendChild(document.createTextNode(line));
      });
    }

    function renderReply(message, text) {
      const tokenPattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
      let lastIndex = 0;
      let match;

      while ((match = tokenPattern.exec(text))) {
        appendTextWithBreaks(message, text.slice(lastIndex, match.index));
        if (match[1]) {
          const strong = document.createElement('strong');
          strong.textContent = match[1];
          message.appendChild(strong);
        } else {
          const href = safeHref(match[3]);
          if (!href) {
            appendTextWithBreaks(message, match[0]);
          } else {
            const link = document.createElement('a');
            link.href = href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = match[2];
            message.appendChild(link);
          }
        }
        lastIndex = tokenPattern.lastIndex;
      }
      appendTextWithBreaks(message, text.slice(lastIndex));
    }

    function scrollMessagesToBottom() {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function appendMessage(role, text) {
      const message = document.createElement('p');
      message.className = 'portfolio-chat-message ' + role;
      if (role === 'assistant') renderReply(message, text);
      else message.textContent = text;
      chatMessages.appendChild(message);
      scrollMessagesToBottom();
      return message;
    }

    function appendTypingIndicator() {
      const indicator = document.createElement('div');
      indicator.className = 'portfolio-chat-message assistant portfolio-chat-typing';
      indicator.setAttribute('role', 'status');
      indicator.setAttribute('aria-label', 'Ibrahim is typing');
      for (let index = 0; index < 3; index += 1) {
        const dot = document.createElement('span');
        dot.setAttribute('aria-hidden', 'true');
        indicator.appendChild(dot);
      }
      chatMessages.appendChild(indicator);
      scrollMessagesToBottom();
      return indicator;
    }

    function setChatOpen(open, focusInput) {
      chatPanel.hidden = !open;
      chatWidget.classList.toggle('is-open', open);
      chatSendButton.setAttribute('aria-expanded', String(open));
      if (open && focusInput) chatInput.focus({ preventScroll: true });
    }

    function setChatBusy(busy) {
      responsePending = busy;
      chatSendButton.disabled = busy;
      chatInput.disabled = busy;
      chatPromptButtons.forEach(function (button) { button.disabled = busy; });
    }

    async function sendChatMessage(text) {
      const question = cleanText(text);
      if (!question || responsePending) return;

      setChatBusy(true);
      setChatOpen(true, false);
      appendMessage('user', question);
      chatInput.value = '';
      const typingIndicator = appendTypingIndicator();

      try {
        await new Promise(function (resolve) { window.setTimeout(resolve, 400); });
        if (typingIndicator.parentNode) typingIndicator.parentNode.removeChild(typingIndicator);
        appendMessage('assistant', answerQuestion(question));
      } finally {
        setChatBusy(false);
      }
    }

    chatForm.addEventListener('submit', function (event) {
      event.preventDefault();
      const question = chatInput.value.trim();
      if (!question) {
        setChatOpen(true, true);
        return;
      }
      sendChatMessage(question);
    });

    chatPromptButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        sendChatMessage(button.getAttribute('data-chat-prompt') || '');
      });
    });

    if (chatCloseButton) {
      chatCloseButton.addEventListener('click', function () { setChatOpen(false, false); });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !chatPanel.hidden) setChatOpen(false, false);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePortfolioChat, { once: true });
  } else {
    initializePortfolioChat();
  }
})();
