import React, { useState, useEffect } from "react";
import {
  Box,
  Text,
  Image,
  SimpleGrid,
  Flex,
  Badge,
  Button,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { BookQuickActions } from "../../BookUI/BookQuickActions";

const BookCardRec = ({ book }) => {
  const volumeInfo = book?.volumeInfo || {};
  const thumbnail =
    volumeInfo.imageLinks?.thumbnail?.replace("http:", "https:") ||
    "/default-book.svg";

  return (
    <>
      <Box
        boxShadow={"lg"}
        rounded="lg"
        width={"100%"}
        mt={{ base: "1%", lg: "1%", md: "1%", sm: "1%" }}
      >
        <Box p={"3"}>
          <Flex>
            <Box
              rounded={"lg"}
              pos={"relative"}
              height={"230px"}
              width="50%"
              _after={{
                transition: "all .3s ease",
                content: '""',
                w: "full",
                h: "full",
                pos: "absolute",
                top: 1,
                left: 0,
                backgroundImage: `url(${thumbnail})`,
                filter: "blur(15px)",
                zIndex: -1,
              }}
              _groupHover={{
                _after: {
                  filter: "blur(20px)",
                },
              }}
            >
              <Image
                alt={volumeInfo.title || "Book Cover"}
                src={thumbnail}
                fallbackSrc="/default-book.svg"
                shadow="2xl"
                rounded={"lg"}
                border="0.5px"
              />
            </Box>

            <Box p={"6"} width="100%">
              <Text fontSize={"1rem"} fontWeight="bold" noOfLines={1}>
                {volumeInfo.title || "No title"}
              </Text>
              <Text
                fontSize={"0.8rem"}
                fontWeight="bold"
                color={"gray"}
                noOfLines={1}
              >
                by {volumeInfo.authors?.[0] || "No authors"}
              </Text>
              <Badge
                colorScheme="purple"
                variant="subtle"
                fontSize="0.7rem"
                px={3}
                py={1}
                borderRadius="full"
                textTransform="uppercase"
                letterSpacing="wider"
              >
                {volumeInfo.categories?.[0] || "No Category"}
              </Badge>

              <Text
                fontSize={"0.8rem"}
                fontWeight="bold"
                color={"gray"}
                noOfLines={1}
                mt="2"
              >
                {volumeInfo.publisher || "No Publisher"} (
                {volumeInfo.publishedDate || "N/A"})
              </Text>

              <Flex pt="10px" align="center" justify="space-between" gap={2}>
                {(() => {
                  const rawId = typeof book?.id === "string" ? book.id.trim() : "";
                  const detailHref =
                    rawId &&
                    !["undefined", "null", "nan"].includes(rawId.toLowerCase())
                      ? `/books/details/${encodeURIComponent(rawId)}`
                      : null;
                  return (
                    <Button
                      as={detailHref ? NextLink : undefined}
                      href={detailHref || undefined}
                      isDisabled={!detailHref}
                      colorScheme={"gray"}
                      size="sm"
                    >
                      Details
                    </Button>
                  );
                })()}
                <BookQuickActions book={book} alwaysVisible />
              </Flex>
            </Box>
          </Flex>
        </Box>
      </Box>
    </>
  );
};

export default BookCardRec;
