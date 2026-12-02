package com.studytalk.call;

import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CallLogService {
    private final CallLogRepository callLogRepository;

    public CallLogService(CallLogRepository callLogRepository) {
        this.callLogRepository = callLogRepository;
    }

    @Transactional
    public Long start(String first, String second) {
        return callLogRepository.save(new CallLog(first, second)).getId();
    }

    @Transactional
    public synchronized void finish(Long id, String endedByUsername) {
        if (id == null) return;
        callLogRepository.findById(id).ifPresent(log -> log.finish(endedByUsername));
    }
}
