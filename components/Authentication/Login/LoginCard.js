import React, { useState, useRef } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Divider,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Icon,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { FaGoogle } from "react-icons/fa";
import { useAuth } from "../../../service/AuthService";
import { EDITORIAL_TOKENS } from "../../../theme/editorialTheme";
import EditorialAuthLayout from "../EditorialAuthLayout";
import { EditorialInlineNotice } from "../../ui/ConfirmModal";

const LoginCard = () => {
  const { login, googleSignIn } = useAuth();
  const router = useRouter();

  const emailRef = useRef();
  const passwordRef = useRef();

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loginUser(e) {
    e.preventDefault();
    const emailVal = emailRef.current?.value?.trim() || "";
    const passwordVal = passwordRef.current?.value || "";

    if (!emailVal || !passwordVal) {
      return setError("Please enter both your email and password.");
    }

    try {
      setError("");
      setLoading(true);
      await login(emailVal, passwordVal);
      const next =
        typeof router.query.next === "string" &&
        router.query.next.startsWith("/") &&
        !router.query.next.startsWith("//")
          ? router.query.next
          : "/";
      router.replace(next);
    } catch {
      setLoading(false);
      setError("Email or password is incorrect. Please try again.");
    }
  }

  async function googleLogin() {
    try {
      setError("");
      await googleSignIn();
    } catch (e) {
      setError(e?.message || "Failed to sign in with Google.");
    }
  }

  return (
    <>
      <Head>
        <title>Sign In · JawaShelf</title>
      </Head>

      <EditorialAuthLayout
        title="Welcome Back"
        subtitle="Sign in to access your synced bookshelves, favourites, and reading progress."
        quote="There is no friend as loyal as a book."
        quoteAuthor="Ernest Hemingway"
      >
        <Box as="form" onSubmit={loginUser}>
          <Stack spacing={4}>
            <FormControl>
              <FormLabel
                fontSize="xs"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.inkMuted}
              >
                Email Address
              </FormLabel>
              <Input
                ref={emailRef}
                type="email"
                placeholder="reader@example.com"
                h="46px"
                borderRadius="10px"
                bg={EDITORIAL_TOKENS.colors.canvas}
              />
            </FormControl>

            <FormControl>
              <Flex justify="space-between" align="center" mb={1.5}>
                <FormLabel
                  fontSize="xs"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  m={0}
                >
                  Password
                </FormLabel>
                <Text
                  as={NextLink}
                  href="/account/changepassword"
                  fontSize="xs"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.accent}
                  _hover={{ textDecoration: "underline" }}
                >
                  Forgot password?
                </Text>
              </Flex>
              <Input
                ref={passwordRef}
                type="password"
                placeholder="••••••••"
                h="46px"
                borderRadius="10px"
                bg={EDITORIAL_TOKENS.colors.canvas}
              />
            </FormControl>

            {error && <EditorialInlineNotice message={error} tone="error" />}

            <Button
              type="submit"
              variant="editorial"
              h="46px"
              w="100%"
              isLoading={loading}
            >
              Sign In
            </Button>

            <HStack spacing={3} py={1}>
              <Divider borderColor={EDITORIAL_TOKENS.colors.border} />
              <Text
                fontSize="xs"
                color={EDITORIAL_TOKENS.colors.inkSubtle}
                flexShrink={0}
              >
                or continue with
              </Text>
              <Divider borderColor={EDITORIAL_TOKENS.colors.border} />
            </HStack>

            <Button
              type="button"
              variant="editorialOutline"
              h="46px"
              w="100%"
              leftIcon={
                <Icon as={FaGoogle} boxSize={4} color={EDITORIAL_TOKENS.colors.ink} />
              }
              onClick={googleLogin}
            >
              Continue with Google
            </Button>

            <Text
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              textAlign="center"
              pt={2}
            >
              New to JawaShelf?{" "}
              <Text
                as={NextLink}
                href="/account/register"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.accent}
                _hover={{ textDecoration: "underline" }}
              >
                Create an account
              </Text>
            </Text>
          </Stack>
        </Box>
      </EditorialAuthLayout>
    </>
  );
};

export default LoginCard;
