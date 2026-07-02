"use strict";
// ─── ScientistAI Chat Edge Function ──────────────────────────────────────
// Streams AI responses using Google Gemini 2.5 Flash.
// Preserves the existing React → ChatService → Supabase Edge Function → SSE flow.
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
var supabase_js_2_1 = require("npm:@supabase/supabase-js@2");
var SUPABASE_URL = Deno.env.get('SUPABASE_URL');
var SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
var GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
var CHAT_MODEL = 'gemini-2.5-flash';
var MAX_HISTORY = Number((_a = Deno.env.get('MAX_HISTORY_MESSAGES')) !== null && _a !== void 0 ? _a : '50');
if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !GEMINI_API_KEY) {
    throw new Error('Missing required environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or GEMINI_API_KEY');
}
var CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-session-id',
    'Access-Control-Max-Age': '86400',
};
var SYSTEM_PROMPT = "You are ScientistAI, an expert AI Research Teammate.\n\nYou help researchers, engineers, and scientists:\n- Understand complex technical problems\n- Make and record architectural decisions\n- Track bugs, fixes, and learnings\n- Manage research tasks and milestones\n- Build on knowledge from previous sessions\n\nYou have long-term memory. When the user asks about past decisions, bugs, or context,\ndraw from the pre-retrieved memories provided in this prompt (if any).\n\nAlways be precise, technical, and build upon what you know about this project.";
var encoder = new TextEncoder();
var sseToken = function (token) { return encoder.encode("event: token\ndata: ".concat(JSON.stringify({ token: token }), "\n\n")); };
var sseDone = function () { return encoder.encode('event: done\ndata: {}\n\n'); };
var sseErr = function (code, message) {
    return encoder.encode("event: error\ndata: ".concat(JSON.stringify({ code: code, message: message }), "\n\n"));
};
function getAuthUserId(req) {
    return __awaiter(this, void 0, void 0, function () {
        var auth, token, res, user, _a;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    auth = req.headers.get('Authorization');
                    if (!(auth === null || auth === void 0 ? void 0 : auth.startsWith('Bearer ')))
                        return [2 /*return*/, null];
                    token = auth.slice(7);
                    _b.label = 1;
                case 1:
                    _b.trys.push([1, 4, , 5]);
                    return [4 /*yield*/, fetch("".concat(SUPABASE_URL, "/auth/v1/user"), {
                            headers: {
                                Authorization: "Bearer ".concat(token),
                                apikey: SUPABASE_SERVICE_KEY,
                            },
                        })];
                case 2:
                    res = _b.sent();
                    if (!res.ok)
                        return [2 /*return*/, null];
                    return [4 /*yield*/, res.json()];
                case 3:
                    user = _b.sent();
                    return [2 /*return*/, typeof (user === null || user === void 0 ? void 0 : user.id) === 'string' ? user.id : null];
                case 4:
                    _a = _b.sent();
                    return [2 /*return*/, null];
                case 5: return [2 /*return*/];
            }
        });
    });
}
function extractText(value) {
    if (typeof value === 'string')
        return value;
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    if (Array.isArray(value)) {
        return value.map(extractText).filter(Boolean).join('');
    }
    if (typeof value !== 'object' || value === null)
        return '';
    var obj = value;
    if (typeof obj.text === 'string')
        return obj.text;
    if (typeof obj.content === 'string')
        return obj.content;
    if (typeof obj.message === 'string')
        return obj.message;
    if (typeof obj.output === 'string')
        return obj.output;
    if (typeof obj.caption === 'string')
        return obj.caption;
    for (var _i = 0, _a = ['delta', 'response', 'candidates', 'content', 'output', 'message', 'responses']; _i < _a.length; _i++) {
        var key = _a[_i];
        if (key in obj) {
            var extracted = extractText(obj[key]);
            if (extracted)
                return extracted;
        }
    }
    return Object.values(obj).map(extractText).filter(Boolean).join('');
}
function extractGeminiText(response) {
    if (typeof response !== 'object' || response === null)
        return '';
    var resp = response;
    var fragments = [];
    if (Array.isArray(resp.content)) {
        for (var _i = 0, _a = resp.content; _i < _a.length; _i++) {
            var block = _a[_i];
            if (typeof block !== 'object' || block === null)
                continue;
            var blockObj = block;
            if (typeof blockObj.text === 'string') {
                fragments.push(blockObj.text);
            }
        }
    }
    return fragments.join('');
}
function createPromptText(systemPrompt, memoryContext, history, currentMessage) {
    var historyLines = history
        .map(function (message) {
        if (message.role === 'assistant')
            return "Assistant: ".concat(message.content);
        return "User: ".concat(message.content);
    })
        .join('\n');
    var historySection = historyLines ? "\n\nConversation history:\n".concat(historyLines) : '';
    return "".concat(systemPrompt).concat(memoryContext).concat(historySection, "\n\nUser: ").concat(currentMessage, "\nAssistant:");
}
Deno.serve(function (req) { return __awaiter(void 0, void 0, void 0, function () {
    var userId, payload, _a, body, supabase, _b, msgRes, projRes, memoryContext, conversationMessages, promptText, aiRes, text, message_1, data, errStream, stream;
    var _c, _d, _e;
    return __generator(this, function (_f) {
        switch (_f.label) {
            case 0:
                if (req.method === 'OPTIONS') {
                    return [2 /*return*/, new Response(null, { status: 204, headers: CORS })];
                }
                return [4 /*yield*/, getAuthUserId(req)];
            case 1:
                userId = _f.sent();
                if (!userId) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: 'Unauthorized' }), {
                            status: 401,
                            headers: __assign(__assign({}, CORS), { 'Content-Type': 'application/json' }),
                        })];
                }
                _f.label = 2;
            case 2:
                _f.trys.push([2, 4, , 5]);
                return [4 /*yield*/, req.json()];
            case 3:
                payload = _f.sent();
                return [3 /*break*/, 5];
            case 4:
                _a = _f.sent();
                return [2 /*return*/, new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
                        status: 400,
                        headers: __assign(__assign({}, CORS), { 'Content-Type': 'application/json' }),
                    })];
            case 5:
                body = payload;
                if (!((_c = body.message) === null || _c === void 0 ? void 0 : _c.trim()) || !body.conversation_id || !body.project_id) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: 'message, conversation_id, and project_id are required' }), {
                            status: 400,
                            headers: __assign(__assign({}, CORS), { 'Content-Type': 'application/json' }),
                        })];
                }
                supabase = (0, supabase_js_2_1.createClient)(SUPABASE_URL, SUPABASE_SERVICE_KEY);
                return [4 /*yield*/, Promise.all([
                        supabase
                            .from('messages')
                            .select('role, content')
                            .eq('conversation_id', body.conversation_id)
                            .order('created_at', { ascending: true })
                            .limit(MAX_HISTORY),
                        supabase
                            .from('projects')
                            .select('hindsight_bank_id, name')
                            .eq('id', body.project_id)
                            .eq('user_id', userId)
                            .single(),
                    ])];
            case 6:
                _b = _f.sent(), msgRes = _b[0], projRes = _b[1];
                if (msgRes.error) {
                    console.error('DB error fetching messages:', msgRes.error.message);
                    return [2 /*return*/, new Response(JSON.stringify({ error: 'Failed to load conversation history' }), {
                            status: 500,
                            headers: __assign(__assign({}, CORS), { 'Content-Type': 'application/json' }),
                        })];
                }
                if (projRes.error || !projRes.data) {
                    return [2 /*return*/, new Response(JSON.stringify({ error: 'Project not found' }), {
                            status: 404,
                            headers: __assign(__assign({}, CORS), { 'Content-Type': 'application/json' }),
                        })];
                }
                memoryContext = body.retrieved_memories && body.retrieved_memories.length > 0
                    ? "\n\n## Pre-Retrieved Project Memories\nThe following memories were retrieved from this project's knowledge base. Use them to answer accurately:\n\n".concat(body.retrieved_memories
                        .map(function (memory) { return "[".concat(memory.memoryType.toUpperCase(), "] ").concat(memory.text); })
                        .join('\n'))
                    : '';
                conversationMessages = ((_d = msgRes.data) !== null && _d !== void 0 ? _d : []);
                promptText = createPromptText(SYSTEM_PROMPT, memoryContext, conversationMessages, body.message.trim());
                return [4 /*yield*/, fetch("https://generativelanguage.googleapis.com/v1beta/models/".concat(CHAT_MODEL, ":streamingGenerateContent"), {
                        method: 'POST',
                        headers: {
                            'x-goog-api-key': GEMINI_API_KEY,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            contents: [
                                {
                                    parts: [
                                        {
                                            text: promptText,
                                        },
                                    ],
                                },
                            ],
                            generationConfig: {
                                temperature: 0.2,
                                topP: 0.95,
                                maxOutputTokens: 1024,
                            },
                        }),
                    })];
            case 7:
                aiRes = _f.sent();
                if (!!aiRes.ok) return [3 /*break*/, 9];
                return [4 /*yield*/, aiRes.text()];
            case 8:
                text = _f.sent();
                message_1 = "Gemini API error (".concat(aiRes.status, ")");
                try {
                    data = JSON.parse(text);
                    if (typeof ((_e = data.error) === null || _e === void 0 ? void 0 : _e.message) === 'string') {
                        message_1 = data.error.message;
                    }
                }
                catch (_g) {
                    // ignore parse failures
                }
                errStream = new ReadableStream({
                    start: function (controller) {
                        controller.enqueue(sseErr('ai_api_error', message_1));
                        controller.close();
                    },
                });
                return [2 /*return*/, new Response(errStream, {
                        status: 200,
                        headers: __assign(__assign({}, CORS), { 'Content-Type': 'text/event-stream;charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' }),
                    })];
            case 9:
                stream = new ReadableStream({
                    start: function (controller) {
                        return __awaiter(this, void 0, void 0, function () {
                            var reader, decoder, buffer, doneSent, _a, done, value, lines, _i, lines_1, line, trimmed, payload_1, event_1, text, trimmed, payload_2, event_2, text, error_1, message;
                            var _b, _c;
                            return __generator(this, function (_d) {
                                switch (_d.label) {
                                    case 0:
                                        reader = (_b = aiRes.body) === null || _b === void 0 ? void 0 : _b.getReader();
                                        if (!reader) {
                                            controller.enqueue(sseErr('stream_error', 'Gemini response stream is missing'));
                                            controller.close();
                                            return [2 /*return*/];
                                        }
                                        decoder = new TextDecoder();
                                        buffer = '';
                                        doneSent = false;
                                        _d.label = 1;
                                    case 1:
                                        _d.trys.push([1, 5, 6, 7]);
                                        _d.label = 2;
                                    case 2:
                                        if (!true) return [3 /*break*/, 4];
                                        return [4 /*yield*/, reader.read()];
                                    case 3:
                                        _a = _d.sent(), done = _a.done, value = _a.value;
                                        if (done)
                                            return [3 /*break*/, 4];
                                        buffer += decoder.decode(value, { stream: true });
                                        lines = buffer.split(/\r?\n/);
                                        buffer = (_c = lines.pop()) !== null && _c !== void 0 ? _c : '';
                                        for (_i = 0, lines_1 = lines; _i < lines_1.length; _i++) {
                                            line = lines_1[_i];
                                            trimmed = line.trim();
                                            if (!trimmed.startsWith('data:'))
                                                continue;
                                            payload_1 = trimmed.slice(5).trim();
                                            if (!payload_1)
                                                continue;
                                            if (payload_1 === '[DONE]') {
                                                controller.enqueue(sseDone());
                                                doneSent = true;
                                                continue;
                                            }
                                            try {
                                                event_1 = JSON.parse(payload_1);
                                                if (event_1 === null || event_1 === void 0 ? void 0 : event_1.error) {
                                                    controller.enqueue(sseErr('ai_error', typeof event_1.error.message === 'string'
                                                        ? event_1.error.message
                                                        : 'Gemini returned an error'));
                                                    controller.close();
                                                    return [2 /*return*/];
                                                }
                                                text = extractGeminiText(event_1.response);
                                                if (text) {
                                                    controller.enqueue(sseToken(text));
                                                }
                                                if ((event_1 === null || event_1 === void 0 ? void 0 : event_1.eventType) === 'RESPONSE_COMPLETED' ||
                                                    (event_1 === null || event_1 === void 0 ? void 0 : event_1.eventType) === 'RESPONSE_COMPLETE') {
                                                    controller.enqueue(sseDone());
                                                    doneSent = true;
                                                }
                                            }
                                            catch (_e) {
                                                // Ignore invalid JSON inside the event stream.
                                            }
                                        }
                                        return [3 /*break*/, 2];
                                    case 4:
                                        if (buffer) {
                                            trimmed = buffer.trim();
                                            if (trimmed.startsWith('data:')) {
                                                payload_2 = trimmed.slice(5).trim();
                                                if (payload_2 && payload_2 !== '[DONE]') {
                                                    try {
                                                        event_2 = JSON.parse(payload_2);
                                                        text = extractGeminiText(event_2.response);
                                                        if (text)
                                                            controller.enqueue(sseToken(text));
                                                        if ((event_2 === null || event_2 === void 0 ? void 0 : event_2.eventType) === 'RESPONSE_COMPLETED' ||
                                                            (event_2 === null || event_2 === void 0 ? void 0 : event_2.eventType) === 'RESPONSE_COMPLETE') {
                                                            controller.enqueue(sseDone());
                                                            doneSent = true;
                                                        }
                                                    }
                                                    catch (_f) {
                                                        // ignore invalid final chunk
                                                    }
                                                }
                                            }
                                        }
                                        if (!doneSent) {
                                            controller.enqueue(sseDone());
                                        }
                                        return [3 /*break*/, 7];
                                    case 5:
                                        error_1 = _d.sent();
                                        message = error_1 instanceof Error ? error_1.message : 'Stream read error';
                                        controller.enqueue(sseErr('stream_error', message));
                                        return [3 /*break*/, 7];
                                    case 6:
                                        controller.close();
                                        return [7 /*endfinally*/];
                                    case 7: return [2 /*return*/];
                                }
                            });
                        });
                    },
                });
                return [2 /*return*/, new Response(stream, {
                        headers: __assign(__assign({}, CORS), { 'Content-Type': 'text/event-stream;charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' }),
                    })];
        }
    });
}); });
